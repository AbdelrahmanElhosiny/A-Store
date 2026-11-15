import { Link, useParams } from "react-router-dom";
import styled from "@emotion/styled";
import LineName from "../../../components/LineName";
import ProductThumb from "../../../components/ProductThumb";
import { ROUTES } from "../../../constant/routes";
import { lineKey } from "../../../features/cart";
import { CustomerProfile, ShipToSnapshot, customerProfile } from "../../../features/customers";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNow from "../../../hooks/useNow";
import { useStoreShipments } from "../../../hooks/useSellerStore";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDateTime, formatDay } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";
import Error404 from "../../Error404";
import ShipmentStatusChip from "../components/ShipmentStatusChip";

// the place only: a new name or phone on the same address isn't elsewhere
const sameAddress = (a: ShipToSnapshot, b: ShipToSnapshot) =>
  a.line1 === b.line1 &&
  (a.line2 ?? "") === (b.line2 ?? "") &&
  a.city === b.city &&
  a.zipCode === b.zipCode;

// One customer as this store knows them: the totals, who and where from
// their latest order, each order's part from this store, and what they buy.
const CustomerDetails: React.FC<{ profile: CustomerProfile }> = ({ profile }) => {
  useDocumentTitle(profile.name);
  const { contact } = profile;

  return (
    <Holder>
      <header className="head">
        <Link className="back" to={ROUTES.sellerCustomers}>All customers</Link>
        <h2>{profile.name}</h2>
      </header>

      <dl className="figures">
        <div>
          <dt>Orders</dt>
          <dd>{profile.orders}</dd>
        </div>
        <div>
          <dt>Units</dt>
          <dd>{profile.units}</dd>
        </div>
        <div>
          <dt>Total spent</dt>
          <dd>{formatPrice(profile.totalSpent)}</dd>
        </div>
        <div>
          <dt>First order</dt>
          <dd>{formatDay(profile.firstOrderAt)}</dd>
        </div>
        <div>
          <dt>Last order</dt>
          <dd>{formatDay(profile.lastOrderAt)}</dd>
        </div>
      </dl>

      <div className="columns">
        <section className="box" aria-labelledby="customer-contact">
          <h3 id="customer-contact">Contact</h3>
          <p className="note">From their latest order</p>
          <address>
            <span>{contact.name}</span>
            <span>{contact.line1}</span>
            {contact.line2 && <span>{contact.line2}</span>}
            <span>{`${contact.city} ${contact.zipCode}`.trim()}</span>
            <span>{contact.phoneNum}</span>
          </address>
        </section>

        <section className="box" aria-labelledby="customer-top">
          <h3 id="customer-top">Buys most</h3>
          {profile.topItems.length === 0 ? (
            <p className="note">Nothing yet: every order was cancelled or returned.</p>
          ) : (
            <ul className="top">
              {profile.topItems.map((item) => (
                <li key={item.itemId}>
                  <ProductThumb className="thumb" name={item.name} image={item.image} />
                  <span className="name">{item.name}</span>
                  <span className="units">{item.units} bought</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="orders" aria-labelledby="customer-orders">
        <h3 id="customer-orders">Orders</h3>
        <table>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Placed</th>
              <th scope="col">Items</th>
              <th scope="col" className="num">Total</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {profile.orderHistory.map((order) => (
              <tr key={order.orderId}>
                <td data-label="Order" className="number">
                  <Link to={ROUTES.sellerOrder(order.orderId)}>{order.number}</Link>
                </td>
                <td data-label="Placed">{formatDateTime(order.placedAt)}</td>
                <td data-label="Items">
                  <ul className="lines">
                    {order.lines.map((line) => (
                      <li key={lineKey(line)}>
                        <LineName
                          name={line.quantity > 1 ? `${line.name} × ${line.quantity}` : line.name}
                          variantLabel={line.variantLabel}
                        />
                      </li>
                    ))}
                  </ul>
                  {!sameAddress(order.shipTo, contact) && (
                    <span className="sent">
                      To {order.shipTo.line1}, {order.shipTo.city}
                    </span>
                  )}
                </td>
                <td data-label="Total" className="num total">{formatPrice(order.total)}</td>
                <td data-label="Status">
                  <ShipmentStatusChip status={order.status} isLate={order.isLate} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Holder>
  );
};

// Only buyers with an order at this store: anyone else is a 404.
const CustomerPage = () => {
  const { buyerId = "" } = useParams();
  const entries = useStoreShipments();
  // ticks: a parcel's status moves on while the page is open
  const now = useNow(true);
  const profile = customerProfile(entries, buyerId, now);
  return profile ? <CustomerDetails profile={profile} /> : <Error404 />;
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  max-width: 960px;
  min-width: 0;

  .head {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);

    h2 {
      margin: 0;
      overflow-wrap: anywhere;
    }
  }
  .back {
    align-self: flex-start;
    color: ${color.primary};
  }

  h3 {
    ${font.Bold}
    margin: 0;
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }
  .note {
    margin: 0;
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  /* -------- figures -------- */
  .figures {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
    gap: var(--space-s);
    margin: 0;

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
      font-size: 1.25rem;
      overflow-wrap: anywhere;
    }
  }

  /* -------- contact and top items -------- */
  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: var(--space-m);
  }
  .box {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
    overflow-wrap: anywhere;
  }
  address {
    display: flex;
    flex-direction: column;
    font-style: normal;
  }
  .top {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);

    li {
      display: grid;
      grid-template-columns: 48px minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--space-s);
    }
    .units {
      font-size: 0.85rem;
      color: ${color.fgMuted};
      white-space: nowrap;
    }
  }

  /* -------- orders -------- */
  .orders {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    th,
    td {
      padding: var(--space-s) var(--space-m);
      text-align: left;
      vertical-align: top;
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
  }
  .lines {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow-wrap: anywhere;
  }
  .sent {
    display: block;
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  /* on phones each order is a block, each cell labelled */
  ${media.phone} {
    table {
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

export default CustomerPage;
