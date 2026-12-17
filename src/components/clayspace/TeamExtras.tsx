// A published person's photo and bio (Studio ONE snapshot), shared by TeamMain
// and AboutMain. Both render nothing when the row has no extra, so the built-in
// team renders exactly as it always has.
import type { TeamExtra } from "@/lib/content";
import { IMAGE_SIZES } from "@/lib/content/media";

export const TeamPhoto = ({ extra }: { extra?: TeamExtra }) => extra?.photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- static export, images unoptimized; a snapshot photo is a remote https URL
    <img src={extra.photo.src} {...(extra.photo.srcSet ? { srcSet: extra.photo.srcSet, sizes: IMAGE_SIZES.teamPhoto } : {})} alt={extra.photo.alt} width={extra.photo.width} height={extra.photo.height} loading="lazy"
        style={{ display: "block", width: 96, height: 96, objectFit: "cover", borderRadius: "var(--cs-radius-card)", marginBottom: 10 }} />
) : null;

export const TeamBio = ({ extra }: { extra?: TeamExtra }) => extra?.bio ? (
    <p style={{ color: "color-mix(in srgb, var(--cs-oxblood) 86%, transparent)", fontSize: "var(--cs-size-xs)", lineHeight: 1.5, margin: "6px 0 0", whiteSpace: "pre-line" }}>{extra.bio}</p>
) : null;
