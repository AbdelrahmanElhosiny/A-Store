import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { MenuItem, TextField } from "@mui/material";
import PeopleOutline from "@mui/icons-material/PeopleOutline";
import EmptyState from "../../../components/EmptyState";
import { ROUTES } from "../../../constant/routes";
import {
  CUSTOMER_SORTS,
  CustomerSort,
  customersForStore,
  parseCustomerSort,
  sortCustomers,
} from "../../../features/customers";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import { useStoreShipments } from "../../../hooks/useSellerStore";
import useSide from "../../../hooks/useSide";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDay } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";

// Everyone who has ordered from this store, from those orders alone.
// The address decides the order: ?sort=recent, else by spend.
const CustomersPage = () => {
  useDocumentTitle("Customers");
  const entries = useStoreShipments();
  const [params, setParams] = useSearchParams();
  const sort = parseCustomerSort(params);
  // the menu renders outside the page, so it takes the side colour itself
  const { side } = useSide();

  const all = useMemo(() => customersForStore(entries), [entries]);
  const rows = sort === "spent" ? all : sortCustomers(all, sort);

  const choose = (next: CustomerSort) =>
    setParams(next === "spent" ? {} : { sort: next }, { replace: true });

  return (
    <Holder>
      <header className="head">
        <h2>Customers</h2>
        {all.length > 0 && (
          <TextField
            select
            size="small"
            label="Sort by"
            className="sort"
            value={sort}
            onChange={(event) => choose(event.target.value as CustomerSort)}
            SelectProps={{ MenuProps: { PaperProps: { className: side } } }}
          >
            {CUSTOMER_SORTS.map(({ id, label }) => (
              <MenuItem key={id} value={id}>{label}</MenuItem>
            ))}
          </TextField>
        )}
      </header>

      {rows.length === 0 ? (
        <EmptyState
          icon={<PeopleOutline />}
          title="No customers yet"
          text="Buyers show up here once they order from your store."
        />
      ) : (
        <table className="customers">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">City</th>
              <th scope="col" className="num">Orders</th>
              <th scope="col" className="num">Units</th>
              <th scope="col" className="num">Total spent</th>
              <th scope="col">Last order</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.buyerId} data-tour={`customer:${row.buyerId}`}>
                <td data-label="Name" className="name">
                  <Link to={ROUTES.sellerCustomer(row.buyerId)}>{row.name}</Link>
                </td>
                <td data-label="City">{row.city}</td>
                <td data-label="Orders" className="num">{row.orders}</td>
                <td data-label="Units" className="num">{row.units}</td>
                <td data-label="Total spent" className="num total">{formatPrice(row.totalSpent)}</td>
                <td data-label="Last order">{formatDay(row.lastOrderAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  min-width: 0;

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s) var(--space-m);

    h2 {
      margin: 0;
    }
  }

  .sort {
    min-width: 180px;
  }

  .customers {
    width: 100%;
    border-collapse: collapse;
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    th,
    td {
      padding: var(--space-s) var(--space-m);
      text-align: left;
      border-bottom: 1px solid ${color.bg2};
    }
    th {
      ${font.Bold}
      font-size: 0.85rem;
      color: ${color.fgMuted};
    }
    .num {
      text-align: right;
    }
    .name a {
      ${font.Bold}
      color: ${color.primary};
      overflow-wrap: anywhere;
    }
    .total {
      ${font.Bold}
    }
    tbody tr:hover {
      background-color: ${color.bg2};
    }
  }

  /* on phones each customer is a block, each cell labelled */
  ${media.phone} {
    .customers {
      background: none;
      border: 0;

      thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
      }
      tbody {
        display: flex;
        flex-direction: column;
        gap: var(--space-s);
      }
      tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: var(--space-xs) var(--space-m);
        padding: var(--space-m);
        background-color: ${color.bg1};
        border: 1px solid ${color.bg2};
      }
      td {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        padding: 0;
        border: 0;
        overflow-wrap: anywhere;
      }
      td::before {
        content: attr(data-label);
        font-size: 0.8rem;
        color: ${color.fgMuted};
      }
      .num {
        text-align: left;
      }
    }
  }
`;

export default CustomersPage;
