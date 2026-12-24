export const SAFETY_PLAN_STORAGE_KEY = "peercare_safety_plan_v1";

export const DEFAULT_TRUSTED_MESSAGE =
  "Halo, hari ini rasanya lagi berat banget buat aku. Boleh ditemani sebentar atau sekadar balas pesanku?";

export interface TrustedContact {
  name: string;
  phone: string;
  prefillMessage: string;
}

export interface PersonalSafetyPlan {
  contacts: TrustedContact[];
  copingNotes: string;
  letterToSelf: string;
  updatedAt: string | null;
}

export const EMPTY_SAFETY_PLAN: PersonalSafetyPlan = {
  contacts: [],
  copingNotes: "",
  letterToSelf: "",
  updatedAt: null,
};

export function hasSafetyPlanContent(plan: PersonalSafetyPlan): boolean {
  return (
    plan.contacts.some((c) => c.name.trim() || c.phone.trim()) ||
    plan.copingNotes.trim().length > 0 ||
    plan.letterToSelf.trim().length > 0
  );
}

export function loadPersonalSafetyPlan(): PersonalSafetyPlan {
  if (typeof window === "undefined") return EMPTY_SAFETY_PLAN;
  try {
    const raw = window.localStorage.getItem(SAFETY_PLAN_STORAGE_KEY);
    if (!raw) return EMPTY_SAFETY_PLAN;
    const parsed = JSON.parse(raw) as Partial<PersonalSafetyPlan>;
    const contacts = Array.isArray(parsed.contacts)
      ? parsed.contacts
          .slice(0, 2)
          .map((c) => ({
            name: typeof c?.name === "string" ? c.name : "",
            phone: typeof c?.phone === "string" ? c.phone : "",
            prefillMessage:
              typeof c?.prefillMessage === "string" && c.prefillMessage.trim()
                ? c.prefillMessage
                : DEFAULT_TRUSTED_MESSAGE,
          }))
          .filter((c) => c.name.trim() || c.phone.trim())
      : [];
    return {
      contacts,
      copingNotes:
        typeof parsed.copingNotes === "string" ? parsed.copingNotes : "",
      letterToSelf:
        typeof parsed.letterToSelf === "string" ? parsed.letterToSelf : "",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return EMPTY_SAFETY_PLAN;
  }
}

export function savePersonalSafetyPlan(plan: PersonalSafetyPlan): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(SAFETY_PLAN_STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function clearPersonalSafetyPlan(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SAFETY_PLAN_STORAGE_KEY);
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function normalizeIndoPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppLink(phoneOrUrl: string, message: string): string {
  const encoded = encodeURIComponent(message);
  if (phoneOrUrl.startsWith("http://") || phoneOrUrl.startsWith("https://")) {
    const sep = phoneOrUrl.includes("?") ? "&" : "?";
    return `${phoneOrUrl}${sep}text=${encoded}`;
  }
  const normalized = normalizeIndoPhone(phoneOrUrl);
  return `https://wa.me/${normalized}?text=${encoded}`;
}
