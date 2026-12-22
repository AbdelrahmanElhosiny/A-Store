import styled from "@emotion/styled";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import { paymentLabel } from "../../features/cardUtils";
import {
  selectActiveBuyer,
  selectDefaultAddress,
  selectDefaultPaymentMethod,
  selectOrdersForBuyer,
} from "../../features/selectors";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { color } from "../../styles/tokens";
import font from "../../styles/font";

// The account's front page: one tile per part of the account
const Overview = () => {
  useDocumentTitle("Your account");
  const buyer = useAppSelector(selectActiveBuyer);
  const address = useAppSelector(selectDefaultAddress);
  const payment = useAppSelector(selectDefaultPaymentMethod);
  const orders = useAppSelector((state) =>
    selectOrdersForBuyer(state, buyer?.id ?? ""),
  );
  if (!buyer) return null;

  // newest first, so the latest is orders[0]
  const ordersText = orders.length
    ? `${orders.length} ${orders.length === 1 ? "order" : "orders"}, latest ${orders[0].number}`
    : "No orders yet";
  const addressText = address
    ? `${address.label}: ${[address.line1, address.city].filter(Boolean).join(", ")}`
    : "No saved addresses";
  const tiles = [
    { title: "Orders", text: ordersText, path: ROUTES.accountOrders },
    { title: "Your addresses", text: addressText, path: ROUTES.accountAddresses },
    {
      title: "Payment methods",
      text: payment ? paymentLabel(payment) : "Manage cards and cash on delivery",
      path: ROUTES.accountPayments,
    },
    { title: "Profile", text: "Your name and when you joined", path: ROUTES.accountProfile },
  ];

  return (
    <Holder>
      <h2>Hello, {buyer.name}</h2>
      <ul className="tiles">
        {tiles.map(({ title, text, path }) => (
          <li key={path}>
            <Link to={path}>
              <strong>{title}</strong>
              <span>{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Holder>
  );
};

const Holder = styled.section`
  h2 {
    margin-top: 0;
    overflow-wrap: anywhere;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
    gap: var(--space-m);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    box-sizing: border-box; /* or the padding pushes it past its cell */
    height: 100%;
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
    color: ${color.fg};
    text-decoration: none;
    transition: border-color 0.15s;

    &:hover {
      border-color: ${color.primary};
    }

    strong {
      ${font.Bold}
    }

    span {
      color: ${color.fgMuted};
      overflow-wrap: anywhere;
    }
  }
`;

export default Overview;
