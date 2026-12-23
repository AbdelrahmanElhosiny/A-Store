// A paragraph on the tour's card. The browser may end a line after a hyphen,
// which would cut an order's number in two: such words stay whole.
const CardText: React.FC<{ text: string }> = ({ text }) => (
  <p className="text">
    {text.split(/([^\s-]+-\S+)/).map((part, i) =>
      i % 2 ? <span key={i} className="whole">{part}</span> : part)}
  </p>
);

export default CardText;
