import { Link, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import EmptyState from "../../../components/EmptyState";
import ProductThumb from "../../../components/ProductThumb";
import { useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { sellerProductsLink } from "../../../features/products";
import { SALES_CHART_CAPTION, revenueByDay, salesChartRange } from "../../../features/salesChart";
import { selectItemsForStore } from "../../../features/selectors";
import { sellerOrdersLink, toSellerOrderRows } from "../../../features/sellerOrders";
import {
  DEFAULT_PERIOD,
  PERIODS,
  Period,
  parsePeriod,
  periodRange,
  storeFigures,
  storeTodo,
  topProducts,
} from "../../../features/storeStats";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNow from "../../../hooks/useNow";
import { useSellerStore, useStoreShipments } from "../../../hooks/useSellerStore";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDateTime } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";
import ShipmentStatusChip from "../components/ShipmentStatusChip";
import SalesChart from "./SalesChart";

const RECENT_ORDERS = 5;

// The seller's front page: what needs doing, each count a link to the list
// it counts; the store's sales over a period (?period=, 7 days by default);
// the latest orders and the best sellers. Only this store's shipments and
// products are read.
const DashboardPage = () => {
  useDocumentTitle("Dashboard");
  const store = useSellerStore();
  const entries = useStoreShipments();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  // ticks: orders turn late while the page is open
  const now = useNow(true);
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params);

  if (items.length === 0 && entries.length === 0) {
    return (
      <Holder>
        <h2>{store.name}</h2>
        <EmptyState
          icon={<StorefrontOutlined />}
          title="Your store is ready"
          text="Add your first product. Orders and sales show up here once buyers find it."
        >
          <Button variant="contained" startIcon={<AddIcon />} component={Link} to={ROUTES.sellerProductNew}>
            Add product
          </Button>
        </EmptyState>
      </Holder>
    );
  }

  const todo = storeTodo(entries, items, store.lowStockAt, now);
  const { from, to } = periodRange(period, now);
  const figures = storeFigures(entries, from, to);
  const chartRange = salesChartRange(period, now, entries);
  const chartDays = chartRange && revenueByDay(entries, chartRange.from, chartRange.to);
  const top = topProducts(entries, from, to);
  const recent = toSellerOrderRows(entries.slice(0, RECENT_ORDERS), now);
  const listed = new Set(items.map(({ id }) => id));
  const periodLabel = PERIODS.find(({ id }) => id === period)!.label;

  const todoLinks = [
    { label: "To pack", count: todo.toPack, to: sellerOrdersLink({ tab: "to-pack" }) },
    { label: "To ship", count: todo.toShip, to: sellerOrdersLink({ tab: "to-ship" }) },
    { label: "Late", count: todo.late, to: sellerOrdersLink({ tab: "all", late: true }), alert: true },
    { label: "Return requests", count: todo.returns, to: sellerOrdersLink({ tab: "returns" }) },
    { label: "Low on stock", count: todo.lowStock, to: sellerProductsLink({ status: "active", stock: "low" }) },
    { label: "Sold out", count: todo.soldOut, to: sellerProductsLink({ status: "active", stock: "out" }) },
  ];
  const tiles = [
    { label: "Revenue", value: formatPrice(figures.revenue) },
    { label: "Orders", value: String(figures.orders) },
    { label: "Units sold", value: String(figures.units) },
    { label: "Average order", value: formatPrice(figures.averageOrderValue) },
  ];

  // the default stays out of the address
  const choose = (id: Period) =>
    setParams(id === DEFAULT_PERIOD ? {} : { period: id }, { replace: true });

  return (
    <Holder>
      <h2>{store.name}</h2>

      <section aria-labelledby="dash-todo" data-tour="todo">
        <h3 id="dash-todo">To do</h3>
        <ul className="todo">
          {todoLinks.map(({ label, count, to: path, alert }) => (
            <li key={label}>
              <Link
                to={path}
                className={[count === 0 && "zero", alert && count > 0 && "alert"].filter(Boolean).join(" ")}
              >
                <span className="label">{label}</span> <strong className="count">{count}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="dash-sales" data-tour="sales">
        <div className="sales-head">
          <h3 id="dash-sales">Sales</h3>
          <div className="periods" role="group" aria-label="Period">
            {PERIODS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={id === period} onClick={() => choose(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <dl className="figures">
          {tiles.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="dash-chart">
        <h3 id="dash-chart">Sales by day</h3>
        {chartDays && period !== "today" ? (
          <SalesChart days={chartDays} caption={SALES_CHART_CAPTION[period]} />
        ) : (
          <p className="none">Sales by day show for 7 days, 30 days and All time.</p>
        )}
      </section>

      <div className="lists">
        <section aria-labelledby="dash-recent">
          <div className="list-head">
            <h3 id="dash-recent">Recent orders</h3>
            <Link to={sellerOrdersLink({ tab: "all" })}>All orders</Link>
          </div>
          {recent.length === 0 ? (
            <p className="none">No orders yet. They show up here as buyers place them.</p>
          ) : (
            <ul className="recent">
              {recent.map((row) => (
                <li key={row.shipmentId}>
                  <Link className="number" to={ROUTES.sellerOrder(row.orderId)}>
                    {row.number}
                  </Link>
                  <span className="total">{formatPrice(row.total)}</span>
                  <span className="buyer">
                    {row.buyerName} · {formatDateTime(row.placedAt)}
                  </span>
                  <span className="status">
                    <ShipmentStatusChip status={row.status} isLate={row.isLate} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="dash-top">
          <div className="list-head">
            <h3 id="dash-top">Top products</h3>
            <span className="note">{periodLabel}</span>
          </div>
          {top.length === 0 ? (
            <p className="none">Nothing sold in this period.</p>
          ) : (
            <ol className="top">
              {top.map((product) => (
                <li key={product.itemId}>
                  <ProductThumb className="thumb" name={product.name} image={product.image} />
                  <span className="name">
                    {listed.has(product.itemId) ? (
                      <Link to={ROUTES.sellerProduct(product.itemId)}>{product.name}</Link>
                    ) : (
                      product.name
                    )}
                  </span>
                  <span className="units">{product.units} sold</span>
                  <span className="revenue">{formatPrice(product.revenue)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  min-width: 0;

  h2 {
    margin: 0;
    overflow-wrap: anywhere;
  }
  h3 {
    margin: 0 0 var(--space-s);
    font-size: 1.1rem;
  }
  section {
    min-width: 0;
  }
  ul,
  ol,
  dl {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* -------- to do -------- */
  .todo {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr));
    gap: var(--space-s);

    a {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      height: 100%;
      box-sizing: border-box;
      padding: var(--space-m);
      background-color: ${color.bg1};
      border: 1px solid ${color.bg2};
      border-left: 4px solid ${color.primary};
      color: ${color.fg};
      text-decoration: none;
      transition: border-color 0.15s;

      &:hover,
      &:focus-visible {
        border-color: ${color.primary};
      }
    }
    .label {
      overflow-wrap: anywhere;
    }
    .count {
      ${font.Bold}
      font-size: 1.6rem;
    }
    /* nothing to do: muted */
    .zero {
      border-left-color: ${color.bg2};
      color: ${color.fgMuted};
    }
    .alert {
      border-left-color: ${color.red};
      .count {
        color: ${color.red};
      }
    }
  }

  /* -------- sales -------- */
  .sales-head,
  .list-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-s) var(--space-m);
    margin-bottom: var(--space-s);

    h3 {
      margin: 0;
    }
  }
  .list-head a {
    color: ${color.primary};
  }
  .note {
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  .periods {
    display: flex;
    flex-wrap: wrap;

    button {
      ${font.Bold}
      min-height: 36px;
      padding: 0 var(--space-m);
      font-size: 0.85rem;
      color: ${color.fg};
      background-color: ${color.bg};
      border: 1px solid ${color.bg2};
      border-radius: 0;
      cursor: pointer;

      & + button {
        margin-left: -1px;
      }
      &:hover {
        border-color: ${color.primary};
      }
      &:focus-visible {
        position: relative;
        outline: 2px solid ${color.primary};
        outline-offset: 2px;
      }
      &[aria-pressed="true"] {
        position: relative;
        background-color: ${color.primary};
        border-color: ${color.primary};
        color: ${color.bg};
      }
    }
  }

  .figures {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr));
    gap: var(--space-s);

    div {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      padding: var(--space-m);
      background-color: ${color.bg1};
      border: 1px solid ${color.bg2};
    }
    dt {
      font-size: 0.85rem;
      color: ${color.fgMuted};
    }
    dd {
      ${font.Bold}
      margin: 0;
      font-size: 1.5rem;
      overflow-wrap: anywhere;
    }
  }

  /* -------- recent orders and top products -------- */
  .lists {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: var(--space-l);
  }
  .none {
    margin: 0;
    padding: var(--space-m);
    color: ${color.fgMuted};
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
  }

  .recent,
  .top {
    display: flex;
    flex-direction: column;
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    li {
      display: grid;
      gap: var(--space-xs) var(--space-m);
      align-items: center;
      padding: var(--space-s) var(--space-m);
      min-width: 0;

      & + li {
        border-top: 1px solid ${color.bg2};
      }
    }
  }

  .recent li {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "number total"
      "buyer status";

    .number {
      ${font.Bold}
      grid-area: number;
      color: ${color.primary};
    }
    .total {
      ${font.Bold}
      grid-area: total;
      text-align: right;
    }
    .buyer {
      grid-area: buyer;
      min-width: 0;
      font-size: 0.85rem;
      color: ${color.fgMuted};
      overflow-wrap: anywhere;
    }
    .status {
      grid-area: status;
      justify-self: end;
    }
  }

  .top li {
    grid-template-columns: 56px minmax(0, 1fr) auto;
    grid-template-areas:
      "thumb name revenue"
      "thumb units revenue";

    .thumb {
      grid-area: thumb;
    }
    .name {
      grid-area: name;
      min-width: 0;
      overflow-wrap: anywhere;

      a {
        color: ${color.fg};
      }
    }
    .units {
      grid-area: units;
      font-size: 0.85rem;
      color: ${color.fgMuted};
    }
    .revenue {
      ${font.Bold}
      grid-area: revenue;
      text-align: right;
    }
  }

  ${media.phone} {
    gap: var(--space-m);

    .recent li {
      grid-template-areas:
        "number total"
        "buyer buyer"
        "status status";
    }
    .recent .status {
      justify-self: start;
    }
  }
`;

export default DashboardPage;
