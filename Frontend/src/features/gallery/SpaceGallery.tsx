import { Image } from "lucide-react";
import { EmptyState, LoadingPanel, WideButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { useRemote } from "../../hooks/useRemote";
import { fetchNASAImages } from "../../services/api";
import { ImageTile, NASA_SOURCE } from "./ImageTile";

/** Four recent images for the home page. */
export function SpaceGallery({ onViewMore }: { onViewMore?: () => void }) {
  const { data, error, loading, savedAt } = useRemote(() => fetchNASAImages("", 4), "gallery", 900000);
  const images = data?.images ?? [];

  if (loading && images.length === 0) return <LoadingPanel label="Loading images..." />;

  return (
    <Panel>
      <PanelHeader
        icon={Image}
        accent="purple"
        title="NASA Image Gallery"
        subtitle="From the NASA image library"
        source={NASA_SOURCE}
        savedAt={savedAt}
      />

      <div className="grid grid-cols-2 gap-3">
        {images.length === 0 && <EmptyState error={error} empty="No images found" className="col-span-2" />}
        {images.map((image, index) => (
          <ImageTile key={index} image={image} />
        ))}
      </div>

      {onViewMore && <WideButton onClick={onViewMore} label="View More Images" />}
    </Panel>
  );
}
