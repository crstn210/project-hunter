import { redirect } from "next/navigation";

// The landing page is now the single entry point for login.
// All auth flows start from the homepage via the MagicDropzone.
export default function LoginPage() {
  redirect("/");
}
