import { ExternalLink } from "lucide-react";
import { ImageWithFallback } from "../../components/ImageWithFallback";
import { NasaImage, nasaDetailsUrl } from "../../services/api";
import { fullDate } from "../../utils/format";

export const NASA_SOURCE = { href: "https://images.nasa.gov/docs/images.nasa.gov_api_docs.pdf", name: "the NASA Image and Video Library API" };

/** A thumbnail linking to its NASA page. The caption appears on hover. */
export function ImageTile({ image, square, detailed }: { image: NasaImage; square?: boolean; detailed?: boolean }) {
  const title = image.title ?? "Untitled";
  return (
    <a
      href={nasaDetailsUrl(image.nasa_id)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${title} on images.nasa.gov`}
      style={{ aspectRatio: square ? "1" : "4 / 3" }}
      className="group relative rounded-lg block overflow-hidden border border-[var(--space-border)] hover:border-[var(--space-accent)] transition-all cursor-pointer"
    >
      <ImageWithFallback src={image.image_url} alt={title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <p className="text-xs text-white">{title}</p>
          <p className="text-[10px] text-white/60">{image.date_created ? fullDate(image.date_created) : "Date not given"}</p>
          {detailed && image.description && <p className="text-[10px] text-white/70 line-clamp-2">{image.description}</p>}
        </div>
        <div className="absolute top-2 right-2">
          <ExternalLink className="w-4 h-4 text-white" />
        </div>
      </div>
    </a>
  );
}
