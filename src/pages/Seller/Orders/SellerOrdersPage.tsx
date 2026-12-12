import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { IconButton, Tab, Tabs } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ReceiptLongOutlined from "@mui/icons-material/ReceiptLongOutlined";
import EmptyState from "../../../components/EmptyState";
import { useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { filterProducts, sellerProductsLink } from "../../../features/products";
import { selectItemsForStore } from "../../../features/selectors";
import {
  ORDER_TABS,
  OrdersQuery,
  OrdersTab,
  countByTab,
  filterOrderRows,
  parseOrdersQuery,
  sellerOrdersLink,
  toSellerOrderRows,
} from "../../../features/sellerOrders";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNow from "../../../hooks/useNow";
import { useSellerStore, useStoreShipments } from "../../../hooks/useSellerStore";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDateTime } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";
import ShipmentStatusChip from "../components/ShipmentStatusChip";

// what the empty list says, by why it's empty
const emptyText = (query: OrdersQuery) => {
  if (query.q) return { title: "No orders match", text: `Nothing here matches “${query.q}”.` };
  if (query.late) return { title: "Nothing late", text: "Every order here went out in time." };
  return { title: "No orders here", text: "Orders show up here as buyers place them." };
};

// The store's orders, one row per shipment of this store, newest first.
// The address decides what shows: ?tab=, ?q= and ?late=1.
const SellerOrdersPage = () => {
  useDocumentTitle("Orders");
  const store = useSellerStore();
  const entries = useStoreShipments();
  // ticks: rows turn late, and parcels arrive, while the page is open
  const now = useNow(true);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = parseOrdersQuery(params);

  const rows = useMemo(() => toSellerOrderRows(entries, now), [entries, now]);
  const counts = countByTab(rows, query.q, query.late);
  const shown = filterOrderRows(rows, query);

  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  const productCount = query.q
    ? filterProducts(items, { q: query.q, status: "all", stock: "all" }, store.lowStockAt).length
    : 0;

  // The field keeps what's typed (spaces too); the address gets it trimmed.
  // A search from the header changes the address, and the field follows.
  const [text, setText] = useState(query.q);
  useEffect(() => {
    setText((current) => (current.trim() === query.q ? current : query.q));
  }, [query.q]);

  // A tab the address doesn't name was only the default: a search leaves
  // it out, so the tab follows the search's default (All). A tab the seller
  // clicked is always written, so it stays.
  const hasTab = params.get("tab") === query.tab;
  const go = (changes: Partial<OrdersQuery>, replace = false) =>
    navigate(
      sellerOrdersLink({ ...query, ...changes }, { keepTab: changes.tab !== undefined || hasTab }),
      { replace },
    );
  const search = (q: string) => go(hasTab ? { q } : { q, tab: undefined }, true);

  // the "Late only" chip goes with its button: focus moves to the open tab
  const tabsRef = useRef<HTMLDivElement>(null);
  const removeLate = () => {
    go({ late: false });
    requestAnimationFrame(() =>
      tabsRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus(),
    );
  };

  return (
    <Holder>
      <header className="head">
        <h2>Orders</h2>
        <form role="search" aria-label="Search orders" className="search" onSubmit={(event) => event.preventDefault()}>
          <input
            type="search"
            aria-label="Search orders"
            placeholder="Order number or buyer"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              search(event.target.value);
            }}
          />
        </form>
      </header>

      <Tabs
        ref={tabsRef}
        className="tabs"
        value={query.tab}
        onChange={(_, tab: OrdersTab) => go({ tab })}
        variant="scrollable"
        scrollButtons={false}
        aria-label="Orders by status"
      >
        {ORDER_TABS.map(({ id, label }) => (
          <Tab
            key={id}
            value={id}
            label={
              <span>
                {label} <span className="count">{counts[id]}</span>
              </span>
            }
          />
        ))}
      </Tabs>

      {(query.late || productCount > 0) && (
        <div className="filters">
          {query.late && (
            <ul aria-label="Active filters">
              <li>
                <span>Late only</span>
                <IconButton size="small" aria-label="Remove Late only" onClick={removeLate}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </li>
            </ul>
          )}
          {productCount > 0 && (
            <Link className="products" to={sellerProductsLink({ q: query.q })}>
              {productCount} {productCount === 1 ? "product matches" : "products match"} “{query.q}”
            </Link>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState icon={<ReceiptLongOutlined />} {...emptyText(query)} />
      ) : (
        <table className="orders">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Buyer</th>
              <th scope="col">Placed</th>
              <th scope="col" className="num">Items</th>
              <th scope="col" className="num">Total</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.shipmentId}>
                <td data-label="Order" className="number">
                  <Link to={ROUTES.sellerOrder(row.orderId)}>{row.number}</Link>
                </td>
                <td data-label="Buyer">{row.buyerName}</td>
                <td data-label="Placed">{formatDateTime(row.placedAt)}</td>
                <td data-label="Items" className="num">{row.units}</td>
                <td data-label="Total" className="num total">{formatPrice(row.total)}</td>
                <td data-label="Status">
                  <ShipmentStatusChip status={row.status} isLate={row.isLate} />
                </td>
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

  .search {
    flex: 0 1 320px;
    min-width: 0;
    display: flex;
    height: 40px;
    box-sizing: border-box;
    background: ${color.bg};
    border: 1px solid ${color.bg2};

    &:focus-within {
      outline: 2px solid ${color.primary};
      outline-offset: 2px;
    }

    input {
      flex: 1;
      width: 0;
      min-width: 0;
      padding-inline: var(--space-s);
      font: inherit;
      color: ${color.fg};
      background: transparent;
      border: 0;
      border-radius: 0;

      &:focus {
        outline: none;
      }
      &::placeholder {
        color: ${color.fgMuted};
        opacity: 1;
      }
    }
  }

  /* -------- tabs -------- */
  .tabs {
    min-height: 0;
    border-bottom: 1px solid ${color.bg2};

    .MuiTab-root {
      ${font.Bold}
      min-height: 44px;
      min-width: 0;
      padding: var(--space-s) var(--space-m);
      text-transform: none;
      color: ${color.fgMuted};
    }
    .MuiTab-root.Mui-selected {
      color: ${color.fg};
    }
    .MuiTabs-indicator {
      height: 3px;
      background-color: ${color.primary};
    }
  }

  .count {
    ${font.Regular}
    margin-left: var(--space-xs);
    padding: 0 var(--space-xs);
    font-size: 0.8rem;
    background-color: ${color.bg2};
    color: ${color.fg};
  }

  /* -------- filters and the products line -------- */
  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);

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
      padding-left: var(--space-s);
      font-size: 0.85rem;
      background-color: ${color.bg1};
      border: 2px solid ${color.primary};

      .MuiIconButton-root {
        color: ${color.fg};
      }
    }
  }

  .products {
    color: ${color.primary};
    overflow-wrap: anywhere;
  }

  /* -------- the table -------- */
  .orders {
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
    .number a {
      ${font.Bold}
      color: ${color.primary};
    }
    .total {
      ${font.Bold}
    }
    tbody tr:hover {
      background-color: ${color.bg2};
    }
  }

  /* below 600 px each row is a block, each cell labelled */
  @media (max-width: 599px) {
    .orders {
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

export default SellerOrdersPage;
