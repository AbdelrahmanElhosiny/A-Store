import styled from "@emotion/styled";
import { Button, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { categoryLabel } from "../../constant/categories";
import {
  ListingQuery,
  RATING_OPTIONS,
  clearFilters,
} from "../../features/listing/listingQuery";
import { Store } from "../../features/types";
import formatPrice from "../../utils/formatPrice";
import font from "../../styles/font";
import { color } from "../../styles/tokens";

interface Props {
  query: ListingQuery; // only known stores
  storesById: Record<string, Store>;
  onChange: (next: ListingQuery) => void;
}

interface Chip {
  key: string;
  label: string;
  remove: () => ListingQuery;
}

const priceLabel = (min: number | null, max: number | null): string => {
  if (min !== null && max !== null)
    return `${formatPrice(min)} to ${formatPrice(max)}`;
  if (min !== null) return `From ${formatPrice(min)}`;
  return `Up to ${formatPrice(max ?? 0)}`;
};

// The active filters as chips, each with an ×, then "Clear all"
const FilterChips: React.FC<Props> = ({ query, storesById, onChange }) => {
  const stores = Object.values(storesById);
  const chips: Chip[] = [];
  if (query.min !== null || query.max !== null)
    chips.push({
      key: "price",
      label: priceLabel(query.min, query.max),
      remove: () => ({ ...query, min: null, max: null }),
    });
  query.stores.forEach((slug) => {
    const store = stores.find((candidate) => candidate.slug === slug);
    if (!store) return;
    chips.push({
      key: `store-${slug}`,
      label: store.name,
      remove: () => ({
        ...query,
        stores: query.stores.filter((other) => other !== slug),
      }),
    });
  });
  const rating = RATING_OPTIONS.find(({ value }) => value === query.minRating);
  if (rating)
    chips.push({
      key: "rating",
      label: rating.label,
      remove: () => ({ ...query, minRating: null }),
    });
  if (query.inStock)
    chips.push({
      key: "instock",
      label: "In stock only",
      remove: () => ({ ...query, inStock: false }),
    });
  if (query.onSale)
    chips.push({
      key: "onsale",
      label: "On sale",
      remove: () => ({ ...query, onSale: false }),
    });
  if (query.category)
    chips.push({
      key: "category",
      label: categoryLabel(query.category),
      remove: () => ({ ...query, category: null }),
    });

  if (!chips.length) return null;

  return (
    <Holder>
      <ul aria-label="Active filters">
        {chips.map(({ key, label, remove }) => (
          <li key={key}>
            <span>{label}</span>
            <IconButton
              size="small"
              aria-label={`Remove ${label}`}
              onClick={() => onChange(remove())}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button size="small" onClick={() => onChange(clearFilters(query))}>
        Clear all
      </Button>
    </Holder>
  );
};

const Holder = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-s);

  /* not display: contents, which drops the list's role in some browsers */
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    ${font.Bold}
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    max-width: 100%;
    padding-left: var(--space-s);
    font-size: 0.85rem;
    background-color: ${color.bg1};
    border: 2px solid ${color.primary};

    span {
      overflow-wrap: anywhere;
    }

    .MuiIconButton-root {
      color: ${color.fg};
    }
  }
`;

export default FilterChips;
