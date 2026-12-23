import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Form, Formik, FormikHelpers, useFormikContext } from "formik";
import { v4 as uuid } from "uuid";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import FocusFirstError from "../../../components/form/FocusFirstError";
import FormikTourForm from "../../../components/tour/FormikTourForm";
import { addNewItem, updateItem } from "../../../features/itemSlice";
import { nextSku } from "../../../features/products";
import { selectItemsForStore } from "../../../features/selectors";
import { Item } from "../../../features/types";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNotification from "../../../hooks/useNotification";
import { useSellerStore, useStoreShipments } from "../../../hooks/useSellerStore";
import { color } from "../../../styles/tokens";
import Error404 from "../../Error404";
import ProductFields from "./ProductFields";
import { listReturnOf } from "./listReturn";
import getItemSchema from "./productSchema";
import {
  ProductFormFields,
  fromFormFields,
  productFieldNames,
  resyncVariantRows,
  toFormFields,
} from "./productForm";
import useDuplicateProduct from "./useDuplicateProduct";

// the guided tour's product has to be in the shop
const TOUR_NEEDS = { status: "active" };

// what the toast says once saved
const savedMessage = (saved: Item, before: Item | null) => {
  if (saved.status === "draft") return `${saved.name} saved as a draft`;
  if (saved.status === "archived") return `${saved.name} archived`;
  return before?.status === "active" ? `${saved.name} saved` : `${saved.name} is now in the shop`;
};

// after a failed save, focus goes to the first field in error, options and
// variant rows included
const FocusFirstProductError: React.FC<{ formRef: React.RefObject<HTMLFormElement> }> = ({ formRef }) => {
  const { values } = useFormikContext<ProductFormFields>();
  const names = useMemo(() => productFieldNames(values), [values]);
  return <FocusFirstError formRef={formRef} names={names} />;
};

// The full product form, new (/seller/products/new) or one of the store's
// own products (/seller/products/:itemId). The address decides which.
const ProductForm: React.FC<{ item: Item | null }> = ({ item }) => {
  const isNew = item === null;
  useDocumentTitle(isNew ? "Add product" : `Edit ${item.name}`);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  // the list the seller came from, filters and all
  const backTo = listReturnOf(useLocation());
  const { showNotification } = useNotification();
  const duplicate = useDuplicateProduct();
  const store = useSellerStore();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  const formRef = useRef<HTMLFormElement>(null);
  // a new product's id exists from the start, so its variant ids can too
  const [itemId] = useState(() => item?.id ?? `item-${uuid()}`);
  // Variant ids never handed out again: the product's own, and every one on
  // this store's order lines for it. A cancelled order's line restocks by
  // its id, so a new variant must not take an old one's, even after the old
  // one was removed and saved, or the product went plain in between.
  const entries = useStoreShipments();
  const usedVariantIds = useMemo(() => {
    const ids = new Set((item?.variants ?? []).map(({ id }) => id));
    entries.forEach(({ shipment }) =>
      shipment.lines.forEach((line) => {
        if (line.itemId === itemId && line.variantId) ids.add(line.variantId);
      }),
    );
    return [...ids].map((id) => ({ id }));
  }, [item?.variants, entries, itemId]);

  // the store's other items' SKUs, upper-cased, with their names
  const skusInUse = useMemo(
    () =>
      Object.fromEntries(
        items
          .filter(({ id }) => id !== item?.id)
          .map(({ sku, name }) => [sku.trim().toUpperCase(), name]),
      ),
    [items, item?.id],
  );
  const schema = useMemo(() => getItemSchema(isNew ? 1 : 0, skusInUse), [isNew, skusInUse]);

  // worked out once per product: a SKU taken meanwhile is caught by the schema
  const [initialValues] = useState((): ProductFormFields =>
    item
      ? toFormFields(item)
      : {
          name: "",
          description: "",
          price: "",
          stockNum: "",
          compareAtPrice: "",
          image: "",
          category: store.categoryFocus,
          sku: nextSku(store.logoLetter, items.map(({ sku }) => sku)),
          status: "active",
          options: [],
          variants: [],
        },
  );

  const submit = (
    values: ProductFormFields,
    { setFieldValue, setSubmitting }: FormikHelpers<ProductFormFields>,
  ) => {
    // Enter in an option field saves without leaving it: the rows must
    // follow the options first. When they don't yet, show the new rows
    // instead of saving.
    const rows = resyncVariantRows(itemId, values, usedVariantIds);
    const idsOf = (list: { id: string }[]) => list.map(({ id }) => id).join(" ");
    if (idsOf(rows) !== idsOf(values.variants)) {
      setFieldValue("variants", rows);
      setSubmitting(false);
      return;
    }
    const saved = fromFormFields(
      item ?? { id: itemId, storeId: store.id, createdAt: Date.now() },
      values,
    );
    dispatch(item ? updateItem(saved) : addNewItem(saved));
    navigate(backTo);
    showNotification({ message: savedMessage(saved, item) });
  };

  return (
    <Holder>
      <header className="head">
        <div>
          <h2>{isNew ? "Add product" : "Edit product"}</h2>
          {item && <p className="subtitle">{item.name}</p>}
        </div>
        {item && (
          <Button variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => duplicate(item)}>
            Duplicate
          </Button>
        )}
      </header>
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={submit}>
        <Form noValidate ref={formRef} data-tour={isNew ? "product-form" : undefined}>
          {/* new products only: the guided tour must never fill in one that exists */}
          {isNew && <FormikTourForm id="product" needs={TOUR_NEEDS} />}
          <FocusFirstProductError formRef={formRef} />
          <ProductFields
            minStock={isNew ? 1 : 0}
            isNew={isNew}
            itemId={itemId}
            usedVariantIds={usedVariantIds}
          />
          <div className="buttons">
            <Button variant="contained" size="large" type="submit" data-tour={isNew ? "product-save" : undefined}>
              Save
            </Button>
            <Button variant="outlined" size="large" component={Link} to={backTo}>
              Cancel
            </Button>
          </div>
        </Form>
      </Formik>
    </Holder>
  );
};

const ProductFormPage = () => {
  const { itemId } = useParams();
  const store = useSellerStore();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  if (itemId === undefined) return <ProductForm key="new" item={null} />;
  // only the store's own products: any other id is the seller 404
  const item = items.find(({ id }) => id === itemId);
  if (!item) return <Error404 />;
  // a new product (Duplicate) gets a fresh form
  return <ProductForm key={item.id} item={item} />;
};

const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  max-width: 720px;
  min-width: 0;

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-s) var(--space-m);

    h2 {
      margin: 0;
    }
  }
  .subtitle {
    margin: var(--space-xs) 0 0;
    color: ${color.fgMuted};
    overflow-wrap: anywhere;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-l);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
`;

export default ProductFormPage;
