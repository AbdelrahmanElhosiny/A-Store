import { Suspense, lazy, useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import { LEGACY_REDIRECTS, ROUTES, ROUTE_PATTERNS } from "../constant/routes";
import useRouteFocus from "../hooks/useRouteFocus";
import whenIdle from "../utils/whenIdle";
import LegacyRedirect from "../pages/LegacyRedirect";
import { startKey } from "./startKey";
import { retryImport } from "../utils/retryImport";

// Load each page and layout only when opened or prefetched.
const load = {
  buyerLayout: () => import("../layout/BuyerLayout"),
  buyHome: () => import("../pages/Buy/Home"),
  category: () => import("../pages/Buy/Category"),
  search: () => import("../pages/Buy/Search"),
  product: () => import("../pages/Buy/Product"),
  storePage: () => import("../pages/Buy/StorePage"),
  cart: () => import("../pages/Buy/Cart"),
  checkout: () => import("../pages/Buy/Checkout"),
  requireBuyer: () => import("../components/RequireBuyer"),
  accountLayout: () => import("../pages/Account/AccountLayout"),
  overview: () => import("../pages/Account/Overview"),
  accountOrders: () => import("../pages/Account/Orders"),
  orderPage: () => import("../pages/Account/OrderPage"),
  addresses: () => import("../pages/Account/Addresses"),
  payments: () => import("../pages/Account/Payments"),
  profile: () => import("../pages/Account/Profile"),
  saved: () => import("../pages/Account/Saved"),
  sellerLayout: () => import("../layout/SellerLayout"),
  sellerProducts: () => import("../pages/Seller/Products/ProductsPage"),
  productForm: () => import("../pages/Seller/Products/ProductFormPage"),
  storeSettings: () => import("../pages/Seller/StoreSettings"),
  dashboard: () => import("../pages/Seller/Dashboard/DashboardPage"),
  signUp: () => import("../pages/SignUp"),
  sellerSignUp: () => import("../pages/Seller/SellerSignUp"),
  sellerOrders: () => import("../pages/Seller/Orders/SellerOrdersPage"),
  sellerOrder: () => import("../pages/Seller/Orders/SellerOrderPage"),
  sellerCustomers: () => import("../pages/Seller/Customers/CustomersPage"),
  sellerCustomer: () => import("../pages/Seller/Customers/CustomerPage"),
  error404: () => import("../pages/Error404"),
};

const BuyerLayout = lazy(() => retryImport(load.buyerLayout));
const BuyHome = lazy(() => retryImport(load.buyHome));
const Category = lazy(() => retryImport(load.category));
const Search = lazy(() => retryImport(load.search));
const Product = lazy(() => retryImport(load.product));
const StorePage = lazy(() => retryImport(load.storePage));
const Cart = lazy(() => retryImport(load.cart));
const Checkout = lazy(() => retryImport(load.checkout));
const RequireBuyer = lazy(() => retryImport(load.requireBuyer));
const AccountLayout = lazy(() => retryImport(load.accountLayout));
const Overview = lazy(() => retryImport(load.overview));
const AccountOrders = lazy(() => retryImport(load.accountOrders));
const OrderPage = lazy(() => retryImport(load.orderPage));
const Addresses = lazy(() => retryImport(load.addresses));
const Payments = lazy(() => retryImport(load.payments));
const Profile = lazy(() => retryImport(load.profile));
const Saved = lazy(() => retryImport(load.saved));
const SellerLayout = lazy(() => retryImport(load.sellerLayout));
const SellerProducts = lazy(() => retryImport(load.sellerProducts));
const ProductForm = lazy(() => retryImport(load.productForm));
const StoreSettings = lazy(() => retryImport(load.storeSettings));
const Dashboard = lazy(() => retryImport(load.dashboard));
const SignUp = lazy(() => retryImport(load.signUp));
const SellerSignUp = lazy(() => retryImport(load.sellerSignUp));
const SellerOrders = lazy(() => retryImport(load.sellerOrders));
const SellerOrder = lazy(() => retryImport(load.sellerOrder));
const SellerCustomers = lazy(() => retryImport(load.sellerCustomers));
const SellerCustomer = lazy(() => retryImport(load.sellerCustomer));
const Error404 = lazy(() => retryImport(load.error404));

// A failed prefetch is fine: the page loads (or fails visibly) when opened.
const prefetch = (loaders: (() => Promise<unknown>)[]) =>
  loaders.forEach((loader) => loader().catch(() => undefined));

// Fetch the starting page and its layout together, avoiding an extra round trip.
// Keyed by startKey (a path with an id shares one key, e.g. "/c/*").
// Keep the build's ROUTE_SOURCES in vite.config.ts in sync.
const START_CODE: Record<string, (() => Promise<unknown>)[]> = {
  [ROUTES.home]: [load.buyerLayout, load.buyHome],
  "/c/*": [load.buyerLayout, load.category],
  [ROUTES.search()]: [load.buyerLayout, load.search],
  "/p/*": [load.buyerLayout, load.product],
  "/store/*": [load.buyerLayout, load.storePage],
  [ROUTES.cart]: [load.buyerLayout, load.cart],
  [ROUTES.checkout]: [load.buyerLayout, load.checkout],
  [ROUTES.account]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.overview],
  [ROUTES.accountOrders]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.accountOrders],
  "/account/orders/*": [load.buyerLayout, load.requireBuyer, load.accountLayout, load.orderPage],
  [ROUTES.accountAddresses]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.addresses],
  [ROUTES.accountPayments]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.payments],
  [ROUTES.accountProfile]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.profile],
  [ROUTES.accountSaved]: [load.buyerLayout, load.requireBuyer, load.accountLayout, load.saved],
  [ROUTES.signUp]: [load.buyerLayout, load.signUp],
  [ROUTES.seller]: [load.sellerLayout, load.dashboard],
  [ROUTES.sellerProducts]: [load.sellerLayout, load.sellerProducts],
  [ROUTES.sellerProductNew]: [load.sellerLayout, load.productForm],
  "/seller/products/*": [load.sellerLayout, load.productForm],
  [ROUTES.sellerOrders]: [load.sellerLayout, load.sellerOrders],
  "/seller/orders/*": [load.sellerLayout, load.sellerOrder],
  [ROUTES.sellerCustomers]: [load.sellerLayout, load.sellerCustomers],
  "/seller/customers/*": [load.sellerLayout, load.sellerCustomer],
  [ROUTES.sellerStore]: [load.sellerLayout, load.storeSettings],
  [ROUTES.sellerSignUp]: [load.sellerLayout, load.sellerSignUp],
};
prefetch(START_CODE[startKey(window.location.pathname)] ?? []);

const RouterIndex = () => {
  useRouteFocus();

  // Once idle, fetch the buyer home and seller dashboard for the next visit.
  useEffect(() => {
    whenIdle().then(() =>
      prefetch([load.buyerLayout, load.buyHome, load.sellerLayout, load.dashboard]),
    );
  }, []);

  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<BuyerLayout />}>
          <Route
            path={ROUTES.home}
            element={<BuyHome />}
          />
          <Route
            path={ROUTE_PATTERNS.category}
            element={<Category />}
          />
          <Route
            path={ROUTES.search()}
            element={<Search />}
          />
          <Route
            path={ROUTE_PATTERNS.product}
            element={<Product />}
          />
          <Route
            path={ROUTE_PATTERNS.store}
            element={<StorePage />}
          />
          <Route
            path={ROUTES.cart}
            element={<Cart />}
          />
          <Route
            path={ROUTES.checkout}
            element={<Checkout />}
          />
          <Route
            path={ROUTES.signUp}
            element={<SignUp />}
          />
          <Route
            path={ROUTES.account}
            element={<RequireBuyer><AccountLayout /></RequireBuyer>}
          >
            <Route index element={<Overview />} />
            <Route
              path={ROUTES.accountOrders}
              element={<AccountOrders />}
            />
            <Route
              path={ROUTE_PATTERNS.accountOrder}
              element={<OrderPage />}
            />
            <Route
              path={ROUTES.accountAddresses}
              element={<Addresses />}
            />
            <Route
              path={ROUTES.accountPayments}
              element={<Payments />}
            />
            <Route
              path={ROUTES.accountProfile}
              element={<Profile />}
            />
            <Route
              path={ROUTES.accountSaved}
              element={<Saved />}
            />
          </Route>
          <Route path="*" element={<Error404 />} />
        </Route>
        <Route path={ROUTES.seller} element={<SellerLayout />}>
          <Route index element={<Dashboard />} />
          <Route
            path={ROUTES.sellerSignUp}
            element={<SellerSignUp />}
          />
          <Route
            path={ROUTES.sellerProducts}
            element={<SellerProducts />}
          />
          <Route
            path={ROUTES.sellerProductNew}
            element={<ProductForm />}
          />
          <Route
            path={ROUTE_PATTERNS.sellerProduct}
            element={<ProductForm />}
          />
          <Route
            path={ROUTES.sellerOrders}
            element={<SellerOrders />}
          />
          <Route
            path={ROUTE_PATTERNS.sellerOrder}
            element={<SellerOrder />}
          />
          <Route
            path={ROUTES.sellerCustomers}
            element={<SellerCustomers />}
          />
          <Route
            path={ROUTE_PATTERNS.sellerCustomer}
            element={<SellerCustomer />}
          />
          <Route
            path={ROUTES.sellerStore}
            element={<StoreSettings />}
          />
          <Route path="*" element={<Error404 />} />
        </Route>
        {Object.entries(LEGACY_REDIRECTS).map(([from, to]) => (
          <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
        ))}
      </Routes>
    </Suspense>
  );
};

export default RouterIndex;
