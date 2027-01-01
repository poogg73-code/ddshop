import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

type MachineSettings = {
  enabled: boolean;
  min_images: number;
  max_images: number;
  require_price_source: boolean;
  watch_folder: string;
  review_folder: string;
  completed_folder: string;
  schedule_local: string;
  timezone: string;
};

export type MachineAuthResult =
  | { ok: true; admin: ReturnType<typeof createAdminClient>; pairingId: string; actorId: string; settings: MachineSettings }
  | { ok: false; status: 401 | 503; error: string };

export async function authenticateOpenbotMachine(request: Request): Promise<MachineAuthResult> {
  const match = request.headers.get("authorization")?.match(/^Bearer (ddopenbot_[A-Za-z0-9_-]{40,80})$/);
  if (!match) return { ok: false, status: 401, error: "Bearer token ไม่ถูกต้อง" };
  try {
    const admin = createAdminClient();
    const tokenHash = createHash("sha256").update(match[1]).digest("hex");
    const [{ data: pairing, error: pairingError }, { data: settings, error: settingsError }] = await Promise.all([
      admin.from("openbot_pairings").select("id,created_by,expires_at,revoked_at").eq("token_hash", tokenHash).maybeSingle(),
      admin.from("openbot_settings").select("enabled,min_images,max_images,require_price_source,watch_folder,review_folder,completed_folder,schedule_local,timezone").eq("id", true).maybeSingle(),
    ]);
    if (pairingError || settingsError) return { ok: false, status: 503, error: "ตรวจสถานะ pairing ไม่สำเร็จ" };
    if (!pairing || pairing.revoked_at || new Date(pairing.expires_at).getTime() <= Date.now() || !settings?.enabled) {
      return { ok: false, status: 401, error: "เครื่องยังไม่จับคู่, โทเคนหมดอายุ/ถูกเพิกถอน หรือ OpenBot ถูกปิด" };
    }
    await admin.from("openbot_pairings").update({ last_used_at: new Date().toISOString() }).eq("id", pairing.id);
    return { ok: true, admin, pairingId: pairing.id, actorId: pairing.created_by, settings };
  } catch {
    return { ok: false, status: 503, error: "OpenBot server credential is unavailable" };
  }
}
