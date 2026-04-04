import { createClient } from "@/lib/supabase/client";

const BUCKET = "goose-media";

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const binary = atob(data);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export async function uploadMedia(blob: Blob, path: string): Promise<string> {
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { upsert: true, contentType: blob.type });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadPhoto(dataUrl: string, userId: string): Promise<string> {
  return uploadMedia(dataUrlToBlob(dataUrl), `${userId}/photo.jpg`);
}

export async function uploadPortrait(dataUrl: string, userId: string): Promise<string> {
  return uploadMedia(dataUrlToBlob(dataUrl), `${userId}/portrait.png`);
}

export async function uploadAudio(blob: Blob, userId: string): Promise<string> {
  return uploadMedia(new Blob([blob], { type: "audio/wav" }), `${userId}/audio.wav`);
}

export async function uploadVoiceMessage(blob: Blob, senderId: string): Promise<string> {
  return uploadMedia(new Blob([blob], { type: "audio/wav" }), `${senderId}/messages/${Date.now()}.wav`);
}

export async function upsertProfile(
  userId: string,
  photoUrl: string | null,
  audioUrl: string | null,
  gooseImg: string | null,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("profiles").upsert({
    user_id: userId,
    photo_url: photoUrl,
    audio_url: audioUrl,
    goose_img: gooseImg,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw error;
}
