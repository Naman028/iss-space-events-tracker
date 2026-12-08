import { FormEvent, useState } from "react";
import { ChevronLeft, ChevronRight, Image } from "lucide-react";
import { EmptyState, Spinner } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { useRemote } from "../../hooks/useRemote";
import { fetchNASAImages } from "../../services/api";
import { ImageTile, NASA_SOURCE } from "./ImageTile";

const PER_PAGE = 24;
const pageButton =
  "px-4 py-2 rounded-lg border border-[var(--space-border)] bg-[var(--space-card)] text-[var(--space-text)] hover:border-[var(--space-accent)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2";

/** The whole NASA library with search and paging. */
export function SpaceGalleryFull({ onBack }: { onBack?: () => void }) {
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  // Search on submit, not on every keystroke.
  const [query, setQuery] = useState("");
  const { data, error, loading, savedAt } = useRemote(() => fetchNASAImages(query, PER_PAGE, page), `gallery|${query}|${page}`);
  const images = data?.images ?? [];
  const pages = data?.pages ?? 0;

  const search = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setQuery(input.trim());
  };

  return (
    <Panel className="">
      <PanelHeader
        icon={Image}
        accent="purple"
        title="NASA Image Gallery"
        subtitle={
          data
            ? `${data.total_hits.toLocaleString("en-US")} images ${query ? `match "${query}"` : "in the library"}`
            : "From the NASA Image and Video Library"
        }
        source={NASA_SOURCE}
        savedAt={savedAt}
        onBack={onBack}
      />

      <form onSubmit={search} className="mb-6">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Search NASA images"
            placeholder="Search all NASA images (e.g. ISS, Mars, Moon). Leave empty to browse everything."
            style={{ minWidth: 0 }}
            className="flex-1 px-4 py-2 rounded-lg border border-[var(--space-border)] bg-[var(--space-card)] text-[var(--space-text)] focus:outline-none focus:border-[var(--space-accent)]"
          />
          <button
            type="submit"
            className="rounded-lg transition-all"
            style={{ background: "var(--space-accent)", color: "var(--space-bg)", padding: "0 18px" }}
          >
            Search
          </button>
        </div>
      </form>

      {loading && <Spinner label="Loading images..." />}
      {!loading && images.length === 0 && <EmptyState error={error} empty="No images found. Try a different search term." />}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
        {images.map((image, index) => (
          <ImageTile key={index} image={image} square detailed />
        ))}
      </div>

      {data && data.total_hits > pages * PER_PAGE && (
        <p className="text-xs text-[var(--space-text-dim)]">
          NASA's service lets only the first 10,000 results be paged through. Search to reach the others, or browse{" "}
          <a href="https://images.nasa.gov/" target="_blank" rel="noreferrer" className="text-[var(--space-accent)]">
            images.nasa.gov
          </a>
          .
        </p>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className={pageButton}>
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-sm text-[var(--space-text-dim)]">
            Page {page} of {pages}
          </span>
          <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pages} className={pageButton}>
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </Panel>
  );
}
