import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import LinkedInProvider from 'next-auth/providers/linkedin'
import ResendProvider from 'next-auth/providers/resend'
import { sendVerificationRequest } from '@/lib/auth/resend'
import { prisma } from '@/lib/prisma'
import { PrismaAdapter } from "@auth/prisma-adapter"
import bcrypt from 'bcryptjs'
import { authLogger } from '@/lib/logger'
import { z } from 'zod'

declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string
      email: string
      needsPasswordReset?: boolean
    } & DefaultSession['user']
  }

  interface User {
    id: string
    email: string
    needsPasswordReset?: boolean
  }
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        try {
          const parsed = loginSchema.safeParse(credentials)
          if (!parsed.success) {
            authLogger.warn({ issues: parsed.error.issues }, 'Invalid login schema')
            return null
          }

          const { email, password } = parsed.data

          const user = await prisma.user.findUnique({
            where: { email },
            include: { profile: true },
          })

          if (!user) {
            authLogger.warn({ email }, 'User not found')
            return null
          }

          if (!user.hashedPassword) {
            authLogger.warn({ email }, 'User has no password (maybe OAuth only)')
            return null
          }

          const passwordValid = await bcrypt.compare(password, user.hashedPassword)
          if (!passwordValid) {
            authLogger.warn({ email }, 'Invalid password')
            return null
          }

          authLogger.info({ userId: user.id, email }, 'User authenticated')
          return {
            id: user.id,
            email: user.email,
            needsPasswordReset: false, // TODO: implement password reset flow
          }
        } catch (error) {
          authLogger.error({ error }, 'Auth error')
          return null
        }
      },
    }),
    LinkedInProvider({
      clientId: process.env.LINKEDIN_CLIENT_ID || "",
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET || "",
      authorization: {
        params: { scope: "openid profile email w_member_social" },
      },
    }),
    ResendProvider({
      from: "Project Hunter <hello@projecthunter.dev>",
      sendVerificationRequest,
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.email = user.email
        token.needsPasswordReset = user.needsPasswordReset
      }

      // We cannot query Prisma here because this callback is often invoked
      // by Next.js `middleware.ts`, which runs on the Vercel Edge Runtime.
      // Prisma requires the full Node.js runtime unless using Accelerate.
      // If DB-level session invalidation is required, we should move away
      // from stateless JWTs to database-backed sessions (`strategy: 'database'`)
      // or perform the check inside React Server Components before rendering.

      return token
    },
    async session({ session, token }) {
      if (!token) return session; // Failsafe if token was destroyed
      if (session.user) {
        session.user.id = token.id as string
        session.user.email = token.email as string
        session.user.needsPasswordReset = token.needsPasswordReset as boolean
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/error',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.AUTH_SECRET,
})