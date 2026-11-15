import styled from "@emotion/styled";
import { DayRevenue } from "../../../features/salesChart";
import { color } from "../../../styles/tokens";
import formatPrice from "../../../utils/formatPrice";

const BAR = 8; // units wide, with a 2-unit gap
const SLOT = 10;
const TOP = 96; // the tallest bar leaves room for the top label

// Revenue per day as bars. The SVG is for the eye and scales to its width;
// a visually hidden table carries the numbers. Labels are HTML so the text
// isn't stretched.
const SalesChart = ({ days, caption }: { days: DayRevenue[]; caption: string }) => {
  const max = Math.max(...days.map(({ revenue }) => revenue), 0);
  return (
    <Holder>
      <div className="plot">
        <span className="axis top">{formatPrice(max)}</span>
        <span className="axis bottom">{formatPrice(0)}</span>
        <svg viewBox={`0 0 ${days.length * SLOT} 100`} preserveAspectRatio="none" aria-hidden="true">
          {days.map(({ day, label, revenue, orders }, index) => {
            const height = revenue > 0 ? (revenue / max) * TOP : 1;
            return (
              <rect
                key={day}
                data-day={day}
                x={index * SLOT + 1}
                y={100 - height}
                width={BAR}
                height={height}
                fill={revenue > 0 ? color.primary : color.bg2}
              >
                <title>{`${label}: ${formatPrice(revenue)}, ${orders} ${orders === 1 ? "order" : "orders"}`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      <div className="days">
        <span>{days[0].label}</span>
        {days.length > 1 && <span>{days[days.length - 1].label}</span>}
      </div>
      <figcaption>{caption}</figcaption>
      <table className="visually-hidden">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Revenue</th>
            <th scope="col">Orders</th>
          </tr>
        </thead>
        <tbody>
          {days.map(({ day, label, revenue, orders }) => (
            <tr key={day}>
              <th scope="row">{label}</th>
              <td>{formatPrice(revenue)}</td>
              <td>{orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Holder>
  );
};

const Holder = styled.figure`
  margin: 0;
  padding: var(--space-m);
  background-color: ${color.bg1};
  border: 1px solid ${color.bg2};

  .plot {
    position: relative;
    padding-left: 56px;
  }
  .axis {
    position: absolute;
    left: 0;
    font-size: 0.8rem;
    color: ${color.fgMuted};
  }
  .top {
    top: 0;
  }
  .bottom {
    bottom: 0;
  }
  svg {
    display: block;
    width: 100%;
    height: 160px;
  }
  .days {
    display: flex;
    justify-content: space-between;
    margin-top: var(--space-xs);
    padding-left: 56px;
    font-size: 0.8rem;
    color: ${color.fgMuted};
  }
  figcaption {
    margin-top: var(--space-xs);
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }
`;

export default SalesChart;
