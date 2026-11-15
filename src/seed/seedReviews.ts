import { BuyerAccount, Order, Review } from "../features/types";

// The starter world's reviews, on delivered seed lines. Each is written two
// days after its order was placed, and a reply comes the day after. Every
// other delivered line is still waiting for its review.

const DAY_MS = 24 * 60 * 60 * 1000;

interface SeedReview {
  shipmentId: string;
  line: number; // 1-based, in the shipment's lines
  stars: number;
  text: string;
  reply?: string;
}

const SEED_REVIEWS: SeedReview[] = [
  {
    shipmentId: "ship-A-10001-tt",
    line: 1,
    stars: 5,
    text: "Light on the wrist and easy to read at night. The strap softened after a week.",
    reply: "Thank you, Ahmed. Glad it suits you.",
  },
  {
    shipmentId: "ship-A-10002-cc",
    line: 1,
    stars: 4,
    text: "Sturdy canvas and long handles. I wish it had an inside pocket.",
  },
  {
    shipmentId: "ship-A-10002-hl",
    line: 1,
    stars: 5,
    text: "Keeps tea hot, and the glaze is even on all four.",
  },
  {
    shipmentId: "ship-A-10003-ps",
    line: 1,
    stars: 3,
    text: "Good sound for the price, but the case scratches easily.",
  },
  {
    shipmentId: "ship-A-10004-cc",
    line: 1,
    stars: 4,
    text: "Slim and well stitched. Six cards fit comfortably.",
  },
  {
    shipmentId: "ship-A-10005-tt",
    line: 1,
    stars: 4,
    text: "Clean dial and it keeps good time. The buckle feels a little thin.",
  },
  {
    shipmentId: "ship-A-10006-hl",
    line: 2,
    stars: 2,
    text: "Nice warm light, but the arm drifts down after a few hours.",
    reply: "Sorry about that, Nour. A quarter turn on the hinge screw stops the drift.",
  },
  {
    shipmentId: "ship-A-10007-cc",
    line: 1,
    stars: 5,
    text: "Fits a 14 inch laptop and still looks neat on the bike.",
  },
];

// The reviews, from the seed orders and buyers. buildSeed then stamps each
// review's id on its lines.
export const buildSeedReviews = (orders: Order[], buyers: BuyerAccount[]): Review[] =>
  SEED_REVIEWS.map(({ shipmentId, line, stars, text, reply }) => {
    const order = orders.find(({ shipments }) => shipments.some(({ id }) => id === shipmentId));
    const shipment = order?.shipments.find(({ id }) => id === shipmentId);
    const ordered = shipment?.lines[line - 1];
    if (!order || !shipment || !ordered) throw new Error(`Seed review: no line ${line} in ${shipmentId}`);
    const buyer = buyers.find(({ id }) => id === order.buyerId);
    if (!buyer) throw new Error(`Seed review: no buyer ${order.buyerId}`);
    const review: Review = {
      id: `rev-${shipmentId.replace(/^ship-/, "")}-${line}`,
      itemId: ordered.itemId,
      storeId: shipment.storeId,
      orderId: order.id,
      shipmentId,
      buyerId: buyer.id,
      authorName: buyer.name,
      stars,
      text,
      createdAt: order.placedAt + 2 * DAY_MS,
    };
    if (reply) review.reply = { text: reply, at: order.placedAt + 3 * DAY_MS };
    return review;
  });
