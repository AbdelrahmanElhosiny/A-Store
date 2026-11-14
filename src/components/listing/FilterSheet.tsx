import { useId } from "react";
import styled from "@emotion/styled";
import {
  Button,
  Dialog,
  FormControlLabel,
  Radio,
  RadioGroup,
  useMediaQuery,
} from "@mui/material";
import DialogHeader from "../DialogHeader";
import FilterPanel from "./FilterPanel";
import {
  ListingQuery,
  SORT_OPTIONS,
  SortId,
  clearFilters,
} from "../../features/listing/listingQuery";
import { ListingFacets } from "../../features/listing/applyListing";
import useSide from "../../hooks/useSide";
import font from "../../styles/font";
import { color } from "../../styles/tokens";

interface Props {
  isOpen: boolean;
  onClose: () => void; // drops the draft
  draft: ListingQuery;
  onDraftChange: (next: ListingQuery) => void;
  onApply: () => void;
  resultCount: number; // for the draft
  facets: ListingFacets; // for the draft
  showStoreFilter: boolean;
  showCategoryFilter: boolean;
}

// -----------------
// JSX
// -----------------
// Phones: the sort and filters on a full-screen sheet. Choices change a
// draft, and the footer shows how many products it would leave. Only
// "Show N results" puts the draft in the address.
const FilterSheet: React.FC<Props> = ({
  isOpen,
  onClose,
  draft,
  onDraftChange,
  onApply,
  resultCount,
  facets,
  showStoreFilter,
  showCategoryFilter,
}) => {
  // the sheet renders outside the page, so it takes the side colour itself
  const { side } = useSide();
  const titleId = useId();
  const sortId = useId();
  const isReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <Holder
      fullScreen
      open={isOpen}
      onClose={onClose}
      aria-labelledby={titleId}
      transitionDuration={isReducedMotion ? 0 : undefined}
      PaperProps={{ className: side }}
    >
      <DialogHeader title="Filter and sort" titleId={titleId} onClose={onClose} />
      <div className="content">
        <fieldset>
          <legend id={sortId}>Sort by</legend>
          <RadioGroup
            aria-labelledby={sortId}
            value={draft.sort}
            onChange={(event) =>
              onDraftChange({ ...draft, sort: event.target.value as SortId })
            }
          >
            {SORT_OPTIONS.map(({ id, label }) => (
              <FormControlLabel
                key={id}
                value={id}
                control={<Radio size="small" />}
                label={label}
              />
            ))}
          </RadioGroup>
        </fieldset>
        <FilterPanel
          query={draft}
          onChange={onDraftChange}
          facets={facets}
          showStoreFilter={showStoreFilter}
          showCategoryFilter={showCategoryFilter}
        />
      </div>
      <div className="footer">
        <Button
          variant="outlined"
          onClick={() => onDraftChange(clearFilters(draft))}
        >
          Clear all
        </Button>
        <Button variant="contained" onClick={onApply}>
          Show {resultCount} {resultCount === 1 ? "result" : "results"}
        </Button>
      </div>
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
// AppDialog's look, full screen
const Holder = styled(Dialog)`
  .MuiDialog-paper {
    font-family: var(--font-sans);
    background-color: ${color.bg1};
    color: ${color.fg};
    padding: var(--space-m) var(--page-gutter) 0;
  }

  .content {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-l);
    padding-block: var(--space-m);
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
  }

  legend {
    ${font.Bold}
    margin-bottom: var(--space-s);
    padding: 0;
    font-size: 0.85rem;
    text-transform: uppercase;
    color: ${color.fgMuted};
  }

  .MuiFormControlLabel-root {
    margin-left: -6px;
    margin-right: 0;
  }

  .footer {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-s);
    padding-block: var(--space-m);
    border-top: 1px solid ${color.bg2};
  }
`;

export default FilterSheet;
