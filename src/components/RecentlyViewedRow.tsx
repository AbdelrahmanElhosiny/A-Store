import { useId, useMemo } from "react";
import styled from "@emotion/styled";
import { useAppSelector } from "../app/hooks";
import { selectRecentlyViewedAll } from "../features/selectors";
import BuyCard from "./BuyCard";

// "Recently viewed": the buyer's last products, newest first. Nothing for a
// guest or an empty list. `excludeId` leaves out the product on screen.
const RecentlyViewedRow: React.FC<{ excludeId?: string }> = ({ excludeId }) => {
  const all = useAppSelector(selectRecentlyViewedAll);
  const items = useMemo(
    () => (excludeId ? all.filter(({ id }) => id !== excludeId) : all),
    [all, excludeId],
  );
  const headingId = useId();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>Recently viewed</h2>
      <Cards>
        {items.map((item) => (
          <BuyCard key={item.id} item={item} />
        ))}
      </Cards>
    </section>
  );
};

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
  gap: var(--space-l);
`;

export default RecentlyViewedRow;
