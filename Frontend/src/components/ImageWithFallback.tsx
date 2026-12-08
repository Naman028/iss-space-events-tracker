import { ImgHTMLAttributes, useState } from "react";
import { ImageOff } from "lucide-react";

/** An image that shows a placeholder icon if it cannot be loaded. */
export function ImageWithFallback({ alt, className = "", style, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-[var(--space-card)] ${className}`} style={style} role="img" aria-label="Image unavailable">
        <ImageOff className="w-6 h-6 text-[var(--space-text-dim)]" />
      </div>
    );
  }
  return <img alt={alt} className={className} style={style} {...rest} onError={() => setFailed(true)} />;
}
