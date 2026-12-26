import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { RegistrationDetails } from "../components/Web3Registration";
import { signInWithMatrixWallet, type Provider } from "./web3Auth";

export async function registerMatrixWallet(details: RegistrationDetails, captchaToken: string, wallet?: Provider, signedSession?: Session) {
  if (!supabase) throw new Error("Supabase non configuré.");
  if (!captchaToken.trim()) throw new Error("Vérification de sécurité requise.");
  const session = signedSession ?? await signInWithMatrixWallet(wallet);
  try {
    // The Edge Function must independently validate the JWT, CAPTCHA,
    // verified Web3 identity and invitation before atomic profile creation.
    const { data, error } = await supabase.functions.invoke("matrix-web3-register", {
      headers: { Authorization: "Bearer " + session.access_token },
      body: {
        displayName: details.displayName,
        invitationCode: details.invitationCode,
        contactEmail: details.contactEmail,
        captchaToken,
      },
    });
    if (error) throw error;
    if (data?.success !== true || typeof data?.memberId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.memberId)) {
      throw new Error("Création du profil non confirmée.");
    }
    return { session, memberId: data.memberId as string };
  } catch (cause) {
    await supabase.auth.signOut({ scope: "local" });
    throw cause;
  }
}
