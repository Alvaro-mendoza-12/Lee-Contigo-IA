import { createCreationLimiter } from "@/lib/creation-limits";
import { getAdultSession } from "@/lib/adult-session";
import { coverInput, isAppropriateArtDescription } from "@/lib/story-creator";
import { z } from "zod";
import { composeStoryPlan } from "@/lib/story-illustrations";
import { verifyParagraph } from "@/lib/narration";
import { illustrationPolicySchema } from "@/lib/illustration-policy";
import {
  illustrationSigningSecret,
  verifyIllustrationPolicy,
} from "@/lib/illustration-authorization";
import { generateCloudflareScenes } from "@/lib/cloudflare-images";
import { hasTextAi } from "@/lib/structured-ai";
import { planRasterScenes } from "@/lib/raster-scene-plan";
import { reserveIllustratedBook } from "@/lib/provider-quota";

export const runtime = "nodejs";
export const maxDuration = 90;

const illustrationLimiter = createCreationLimiter();
const vectorInput = z
  .object({
    artDescription: z.string().min(20).max(280),
    scenes: z.array(z.string().min(20).max(700)).length(6),
    authorizations: z.array(z.string().max(200)).length(6).optional(),
    illustrationPolicy: illustrationPolicySchema.optional(),
    adultReviewed: z.literal(true),
  })
  .strict();

function reply(body: unknown, status = 200, retryAfter?: number) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const expectedHost =
        request.headers.get("host") ?? new URL(request.url).host;
      if (new URL(origin).host !== expectedHost)
        return reply({ error: "Origen no permitido." }, 403);
    } catch {
      return reply({ error: "Origen no permitido." }, 403);
    }
  }
  if (!request.headers.get("content-type")?.includes("application/json"))
    return reply({ error: "Se esperaba JSON." }, 415);
  if (Number(request.headers.get("content-length") ?? 0) > 9000)
    return reply({ error: "Solicitud demasiado grande." }, 413);

  const adult = await getAdultSession();
  if (!adult)
    return reply(
      { error: "Abre la cuenta de adulto para ilustrar el cuento." },
      401,
    );
  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > 9000)
      return reply({ error: "Solicitud demasiado grande." }, 413);
    raw = JSON.parse(body);
  } catch {
    return reply({ error: "Solicitud no válida." }, 400);
  }
  const vector = vectorInput.safeParse(raw);
  if (vector.success) {
    const input = vector.data;
    const policy = input.illustrationPolicy;
    const signingSecret = illustrationSigningSecret();
    const narrationSecret = process.env.ELEVENLABS_API_KEY;
    const authorized = policy
      ? signingSecret &&
        verifyIllustrationPolicy(
          input.scenes,
          input.artDescription,
          policy,
          signingSecret,
        )
      : narrationSecret &&
        input.authorizations?.every((token, i) =>
          verifyParagraph(input.scenes[i], token, narrationSecret),
        );
    if (!authorized || !isAppropriateArtDescription(input.artDescription))
      return reply(
        { error: "El libro no tiene una autorización válida." },
        400,
      );
    const plan = composeStoryPlan(input.scenes, input.artDescription);
    const source = "composed";
    const token = process.env.CLOUDFLARE_API_TOKEN;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const configured =
      policy &&
      token &&
      accountId &&
      illustrationLimiter.reserve(adult.subject).allowed;
    // Generated images draw from the adult's weekly allowance. Without it the
    // book keeps its drawn scenes, which are always available.
    const allowance = configured ? await reserveIllustratedBook() : null;
    const canGenerate = configured && allowance === "allowed";
    let imageReference = input.artDescription;
    let imageScenes = input.scenes;
    if (canGenerate && hasTextAi()) {
      try {
        const brief = await planRasterScenes({
          description: input.artDescription,
          paragraphs: input.scenes,
          signal: request.signal,
        });
        imageReference = brief.characters;
        imageScenes = brief.scenes;
      } catch {
        // The approved original passages remain usable if text AI is unavailable.
        console.warn("raster_scene_plan_unavailable");
      }
    }
    const pageImages = canGenerate
      ? await generateCloudflareScenes({
          plan,
          description: imageReference,
          paragraphs: imageScenes,
          allowHumanAnimalHybrids: policy.allowHumanAnimalHybrids,
          token,
          accountId,
          signal: request.signal,
        })
      : undefined;
    return reply({
      layout: "vector",
      source,
      illustrationPlan: plan,
      pageImages,
      imageSource: pageImages?.some(Boolean) ? "cloudflare" : "composed",
      ...(allowance === "plan_allowance"
        ? { illustrationAllowance: "used" }
        : {}),
    });
  }
  const parsed = coverInput.safeParse(raw);
  if (
    !parsed.success ||
    !isAppropriateArtDescription(parsed.data.artDescription) ||
    parsed.data.scenes?.some((scene) => !isAppropriateArtDescription(scene))
  )
    return reply({ error: "No pudimos preparar esa ilustración." }, 400);
  // Older clients can still display collection art for unsigned descriptions.
  return reply({
    cover: "/images/lectura-paisajes.png",
    layout: "atlas",
    source: "collection",
  });
}
