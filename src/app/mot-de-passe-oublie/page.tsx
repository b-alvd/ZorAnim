import { PRIVATE_PAGE, fullTitle } from "@/lib/seo";
import ForgotForm from "./ForgotForm";

export const metadata = { ...PRIVATE_PAGE, title: fullTitle("Mot de passe oublié") };

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
