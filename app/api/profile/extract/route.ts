import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
const PDFParser = require('pdf2json')
import { extractProfileFromCV } from '@/lib/ai/deepseek'
import logger from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    let cvText = ''
    if (file.type === 'application/pdf') {
      cvText = await new Promise((resolve, reject) => {
        const pdfParser = new PDFParser(null, 1);
        pdfParser.on('pdfParser_dataError', (errData: any) => reject(errData.parserError));
        pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
          resolve(pdfParser.getRawTextContent());
        });
        pdfParser.parseBuffer(buffer);
      });
    } else {
      return NextResponse.json({ error: 'Only PDF files are currently supported for extraction.' }, { status: 400 })
    }

    if (!cvText || !cvText.trim()) {
      return NextResponse.json({ error: 'Could not extract text from PDF.' }, { status: 400 })
    }

    logger.info(`Extracted ${cvText.length} characters from CV, sending to DeepSeek for analysis...`)

    // Use DeepSeek to extract structured profile
    const extractedData = await extractProfileFromCV(cvText)

    // Save profile to database immediately so the timeline works
    const prefsJson = JSON.stringify({
      remoteOnly: false, minSalary: 0, locations: [],
      industry: extractedData.industry || "",
      blacklistedCompanies: [],
      seniority: extractedData.seniority || "",
      rejectedKeywords: [],
      experience: extractedData.experience || [],
      education: extractedData.education || [],
      name: extractedData.name || "",
    });

    await prisma.profile.upsert({
      where: { userId: session.user.id },
      update: { cvText, cvJson: JSON.stringify(extractedData), skills: JSON.stringify(extractedData.skills), preferences: prefsJson },
      create: { userId: session.user.id, cvText, cvJson: JSON.stringify(extractedData), skills: JSON.stringify(extractedData.skills), preferences: prefsJson },
    });

    if (extractedData.name) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: { name: extractedData.name }
      });
    }

    // Map the deepseek output back to the format the UI expects for the onboarding summary
    const responseData = {
      titles: [extractedData.industry + ' Professional'], // Fallback title based on industry
      skills: extractedData.skills.slice(0, 10), // Take top 10
      location: 'Remote', // We'll refine this later if DeepSeek extracts location
      experience: extractedData.seniority,
      rawProfile: extractedData // pass the full structured data for the frontend to use if needed
    }

    // If we extracted specific titles from experience, use them instead of the generic one
    if (extractedData.experience.length > 0) {
      const recentTitles = extractedData.experience.map((e: any) => e.title).filter(Boolean).slice(0, 3)
      if (recentTitles.length > 0) {
        responseData.titles = recentTitles
      }
    }

    return NextResponse.json(responseData)
  } catch (error) {
    logger.error({ error }, '[Onboarding] Error extracting CV')
    return NextResponse.json({ error: 'Failed to extract CV data' }, { status: 500 })
  }
}

