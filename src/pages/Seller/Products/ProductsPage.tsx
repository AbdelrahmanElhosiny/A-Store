import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button, Checkbox, IconButton, Menu, MenuItem, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import ConfirmDialog from "../../../components/ConfirmDialog";
import EmptyState from "../../../components/EmptyState";
import PriceTag from "../../../components/PriceTag";
import ProductThumb from "../../../components/ProductThumb";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { categoryLabel } from "../../../constant/categories";
import { ROUTES } from "../../../constant/routes";
import { adjustStock, removeItem, setItemsStatus } from "../../../features/itemSlice";
import {
  ITEM_STATUS_LABEL,
  ProductFilters,
  canDelete,
  filterProducts,
  hasVariantsLabel,
  itemIdsWithOrders,
  parseProductFilters,
  planBulkDelete,
  sellerProductsLink,
  stockLevel,
  unitsSoldByItem,
} from "../../../features/products";
import { itemPriceProps } from "../../../features/pricing";
import { selectItemsForStore } from "../../../features/selectors";
import { Item, ItemStatus } from "../../../features/types";
import { hasVariants } from "../../../features/variants";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNotification from "../../../hooks/useNotification";
import useSide from "../../../hooks/useSide";
import { useSellerStore, useStoreShipments } from "../../../hooks/useSellerStore";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import BulkBar from "./BulkBar";
import BulkStockDialog from "./BulkStockDialog";
import { FromList } from "./listReturn";
import QuickEditCell from "./QuickEditCell";
import useDuplicateProduct from "./useDuplicateProduct";

const STATUS_OPTIONS: { value: ProductFilters["status"]; label: string }[] = [
  { value: "all", label: "Any status" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Drafts" },
  { value: "archived", label: "Archived" },
];
const STOCK_OPTIONS: { value: ProductFilters["stock"]; label: string }[] = [
  { value: "all", label: "Any stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Sold out" },
];
// "1 product archived", "3 products set to draft"
const STATUS_DONE: Record<ItemStatus, string> = {
  active: "set to active",
  draft: "set to draft",
  archived: "archived",
};
const products = (count: number) => `${count} ${count === 1 ? "product" : "products"}`;
const drafts = (count: number) => `${count} ${count === 1 ? "draft" : "drafts"}`;

// What a dialog acts on, fixed when it opens: the selection clears on
// confirm, and the dialog must not change while it animates out.
type Dialog =
  | { kind: "bulk-delete"; deletable: Item[]; skipped: number }
  | { kind: "bulk-stock"; changed: Item[]; skipped: number }
  | { kind: "delete"; item: Item };

// The store's products, every status, in a table: filters in the address,
// quick price and stock edits, a menu per row and bulk actions. A product
// with variants has no quick edits: its prices and stocks are per variant,
// edited in one place, the product form.
const ProductsPage = () => {
  useDocumentTitle("Products");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { showNotification } = useNotification();
  const duplicate = useDuplicateProduct();
  const store = useSellerStore();
  const items = useAppSelector((state) => selectItemsForStore(state, store.id));
  const entries = useStoreShipments();
  const [params] = useSearchParams();
  const filters = parseProductFilters(params);
  // menus render outside the page, so they take the side colour themselves
  const { side } = useSide();
  const sideMenu = { MenuProps: { PaperProps: { className: side } } };
  // the form goes back to this list, filters and all, once saved
  const fromList: FromList = { from: sellerProductsLink(filters) };

  // the store's own shipments only: units sold, and which items are on an order
  const sold = useMemo(() => unitsSoldByItem(entries), [entries]);
  const withOrders = useMemo(
    () => itemIdsWithOrders(entries.map(({ order, shipment }) => ({ ...order, shipments: [shipment] }))),
    [entries],
  );
  const shown = filterProducts(items, filters, store.lowStockAt);

  // the field keeps what's typed; the address gets it trimmed
  const [text, setText] = useState(filters.q);
  useEffect(() => {
    setText((current) => (current.trim() === filters.q ? current : filters.q));
  }, [filters.q]);
  const go = (changes: Partial<ProductFilters>, replace = false) =>
    navigate(sellerProductsLink({ ...filters, ...changes }), { replace });

  // Selection: only the rows shown count, so a filter never leaves a
  // hidden product selected for a bulk action.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selected = shown.filter(({ id }) => selectedIds.has(id));
  const allShownSelected = shown.length > 0 && selected.length === shown.length;
  const toggle = (id: string) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelectedIds(allShownSelected ? new Set() : new Set(shown.map(({ id }) => id)));
  const clearSelection = () => setSelectedIds(new Set());

  // the dialog stays set while it animates out; only `isOpen` clears
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const open = (next: Dialog) => {
    setDialog(next);
    setIsDialogOpen(true);
  };
  const closeDialog = () => setIsDialogOpen(false);

  const [menu, setMenu] = useState<{ anchor: HTMLElement; item: Item } | null>(null);
  const closeMenu = () => setMenu(null);

  // -------- focus --------
  // A bulk action clears the selection, so the bulk bar (and the button or
  // menu that was used) goes away; a deleted or filtered-out row takes its
  // "More for …" button with it. Focus then moves to something that stays,
  // once the menu or dialog has handed it back to the missing button.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const moreButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusLater = (pick: () => HTMLElement | null | undefined) =>
    requestAnimationFrame(() => {
      const target = pick() ?? headingRef.current;
      if (!target || !target.isConnected) return;
      if (target === headingRef.current) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  // the select-all box, or the heading when the table is gone
  const focusAfterBulk = () => focusLater(() => selectAllRef.current);
  // The row's own button while it's still listed; else the next row's,
  // else the one before, else the heading.
  const focusAfterRow = (item: Item) => {
    const index = shown.findIndex(({ id }) => id === item.id);
    const nearby = [item, ...shown.slice(index + 1), ...shown.slice(0, Math.max(index, 0)).reverse()];
    focusLater(() =>
      nearby.map(({ id }) => moreButtons.current.get(id)).find((button) => button?.isConnected),
    );
  };

  // -------- actions --------
  const bulkStatus = (status: ItemStatus) => {
    dispatch(setItemsStatus({ ids: selected.map(({ id }) => id), status }));
    showNotification({ message: `${products(selected.length)} ${STATUS_DONE[status]}` });
    clearSelection();
    focusAfterBulk();
  };
  const archiveOne = (item: Item) => {
    dispatch(setItemsStatus({ ids: [item.id], status: "archived" }));
    showNotification({ message: `${item.name} archived` });
    focusAfterRow(item);
  };
  const bulkPlan = planBulkDelete(selected, withOrders);
  const deleteDrafts = (deletable: Item[]) => {
    deletable.forEach(({ id }) => dispatch(removeItem(id)));
    showNotification({ message: `${drafts(deletable.length)} deleted` });
    clearSelection();
    focusAfterBulk();
  };
  const deleteOne = (item: Item) => {
    if (!canDelete(item, withOrders)) return;
    dispatch(removeItem(item.id));
    showNotification({ message: `${item.name} deleted` });
    focusAfterRow(item);
  };
  const changeStock = (changed: Item[], by: number) => {
    dispatch(adjustStock({ ids: changed.map(({ id }) => id), by }));
    showNotification({ message: `Stock changed on ${products(changed.length)}` });
    closeDialog();
    clearSelection();
    focusAfterBulk();
  };

  const isFiltered = filters.q !== "" || filters.status !== "all" || filters.stock !== "all";

  return (
    <Holder>
      <header className="head">
        <h2 ref={headingRef}>Products</h2>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          component={Link}
          to={ROUTES.sellerProductNew}
          state={fromList}
          data-tour="add-product"
        >
          Add product
        </Button>
      </header>

      <div className="filters">
        <form role="search" aria-label="Product search" className="search" onSubmit={(event) => event.preventDefault()}>
          <input
            type="search"
            aria-label="Search products"
            placeholder="Name or SKU"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              go({ q: event.target.value }, true);
            }}
          />
        </form>
        <TextField
          select
          size="small"
          label="Status"
          value={filters.status}
          SelectProps={sideMenu}
          onChange={(event) => go({ status: event.target.value as ProductFilters["status"] })}
        >
          {STATUS_OPTIONS.map(({ value, label }) => (
            <MenuItem key={value} value={value}>{label}</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Stock"
          value={filters.stock}
          SelectProps={sideMenu}
          onChange={(event) => go({ stock: event.target.value as ProductFilters["stock"] })}
        >
          {STOCK_OPTIONS.map(({ value, label }) => (
            <MenuItem key={value} value={value}>{label}</MenuItem>
          ))}
        </TextField>
        {isFiltered && (
          <p className="summary">
            {shown.length} of {products(items.length)}
          </p>
        )}
      </div>

      {selected.length > 0 && (
        <BulkBar
          count={selected.length}
          canDeleteAny={bulkPlan.deletable.length > 0}
          onSetStatus={bulkStatus}
          onAdjustStock={() => {
            const changed = selected.filter((item) => !hasVariants(item));
            open({ kind: "bulk-stock", changed, skipped: selected.length - changed.length });
          }}
          onDeleteDrafts={() =>
            open({ kind: "bulk-delete", deletable: bulkPlan.deletable, skipped: bulkPlan.skipped.length })
          }
          onClear={() => {
            clearSelection();
            focusAfterBulk();
          }}
        />
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<Inventory2OutlinedIcon />}
          title="No products yet"
          text="Add your first product. Save it as a draft until it's ready for the shop."
        >
          <Button variant="contained" startIcon={<AddIcon />} component={Link} to={ROUTES.sellerProductNew}>
            Add product
          </Button>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<Inventory2OutlinedIcon />}
          title="No products match"
          text="Nothing here matches these filters."
        >
          <Button variant="outlined" component={Link} to={ROUTES.sellerProducts}>
            Clear filters
          </Button>
        </EmptyState>
      ) : (
        // wider than its box (a long name, a large font): it scrolls on its
        // own, never the page
        <div className="table-box">
          <table className="products">
            <thead>
              <tr>
                <th scope="col" className="select">
                  <Checkbox
                    inputRef={selectAllRef}
                    checked={allShownSelected}
                    indeterminate={selected.length > 0 && !allShownSelected}
                    onChange={toggleAll}
                    inputProps={{ "aria-label": "Select all shown products" }}
                  />
                </th>
                <th scope="col" className="picture">Picture</th>
                <th scope="col">Name</th>
                <th scope="col">SKU</th>
                <th scope="col">Category</th>
                <th scope="col">Price</th>
                <th scope="col">Stock</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Sold</th>
                <th scope="col" className="more">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((item) => {
                const level = stockLevel(item.stockNum, store.lowStockAt);
                return (
                  <tr key={item.id} className={selectedIds.has(item.id) ? "selected" : undefined}>
                    <td className="select">
                      <Checkbox
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggle(item.id)}
                        inputProps={{ "aria-label": `Select ${item.name}` }}
                      />
                    </td>
                    <td className="picture">
                      <ProductThumb className="thumb" name={item.name} image={item.image} />
                    </td>
                    <td className="name">
                      <Link to={ROUTES.sellerProduct(item.id)} state={fromList}>{item.name}</Link>
                    </td>
                    <td data-label="SKU" className="sku">{item.sku}</td>
                    <td data-label="Category">{categoryLabel(item.category)}</td>
                    {hasVariants(item) ? (
                      <>
                        <td data-label="Price">
                          <PriceTag className="table-price" {...itemPriceProps(item)} />
                        </td>
                        <td data-label="Stock">
                          <span className="variant-stock">
                            <span className={level === "ok" ? undefined : `tone ${level}`}>
                              {hasVariantsLabel(item)}
                            </span>
                            <Link to={ROUTES.sellerProduct(item.id)} state={fromList}>
                              Edit variants
                            </Link>
                          </span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td data-label="Price">
                          <QuickEditCell item={item} field="price" />
                        </td>
                        <td data-label="Stock">
                          <QuickEditCell item={item} field="stockNum" tone={level === "ok" ? undefined : level} />
                        </td>
                      </>
                    )}
                    <td data-label="Status">
                      <span className={`chip ${item.status}`}>{ITEM_STATUS_LABEL[item.status]}</span>
                    </td>
                    <td data-label="Sold" className="num" data-testid="sold">{sold[item.id] ?? 0}</td>
                    <td className="more">
                      <IconButton
                        ref={(button) => {
                          if (button) moreButtons.current.set(item.id, button);
                          else moreButtons.current.delete(item.id);
                        }}
                        aria-label={`More for ${item.name}`}
                        aria-haspopup="menu"
                        onClick={(event) => setMenu({ anchor: event.currentTarget, item })}
                      >
                        <MoreVertIcon />
                      </IconButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={closeMenu} PaperProps={{ className: side }}>
        {menu && [
          <MenuItem
            key="edit"
            component={Link}
            to={ROUTES.sellerProduct(menu.item.id)}
            state={fromList}
            onClick={closeMenu}
          >
            Edit
          </MenuItem>,
          <MenuItem key="duplicate" onClick={() => { closeMenu(); duplicate(menu.item); }}>
            Duplicate
          </MenuItem>,
          menu.item.status !== "archived" && (
            <MenuItem key="archive" onClick={() => { closeMenu(); archiveOne(menu.item); }}>
              Archive
            </MenuItem>
          ),
          canDelete(menu.item, withOrders) ? (
            <DangerItem key="delete" onClick={() => { closeMenu(); open({ kind: "delete", item: menu.item }); }}>
              Delete
            </DangerItem>
          ) : (
            <WhyItem key="why" disabled>
              Has orders, so it can be archived, not deleted.
            </WhyItem>
          ),
        ]}
      </Menu>

      {dialog?.kind === "bulk-delete" && (
        <ConfirmDialog
          isOpen={isDialogOpen}
          onClose={closeDialog}
          title={`Delete ${drafts(dialog.deletable.length)}?`}
          text={
            dialog.skipped === 0
              ? "This can't be undone."
              : `This can't be undone. ${dialog.skipped} selected ${
                  dialog.skipped === 1
                    ? "product has orders or isn't a draft, so it stays"
                    : "products have orders or aren't drafts, so they stay"
                }.`
          }
          confirmLabel="Delete"
          tone="error"
          onConfirm={() => deleteDrafts(dialog.deletable)}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          isOpen={isDialogOpen}
          onClose={closeDialog}
          title={`Delete ${dialog.item.name}?`}
          text="This can't be undone. It leaves every cart and wishlist it's in."
          confirmLabel="Delete"
          tone="error"
          onConfirm={() => deleteOne(dialog.item)}
        />
      )}
      {dialog?.kind === "bulk-stock" && (
        <BulkStockDialog
          isOpen={isDialogOpen}
          onClose={closeDialog}
          count={dialog.changed.length + dialog.skipped}
          skippedCount={dialog.skipped}
          onApply={(by) => changeStock(dialog.changed, by)}
        />
      )}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
// The row menu renders outside the page: its items carry their own colours.
const DangerItem = styled(MenuItem)`
  && {
    color: ${color.red};
  }
`;
// why Delete isn't offered: a note, readable rather than greyed out
const WhyItem = styled(MenuItem)`
  &&.Mui-disabled {
    max-width: 18rem;
    white-space: normal;
    color: ${color.fgMuted};
    opacity: 1;
  }
`;

const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  min-width: 0;

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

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

  /* -------- search and filters -------- */
  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);

    .MuiTextField-root {
      min-width: 9.5rem;
    }
  }
  .summary {
    margin: 0;
    color: ${color.fgMuted};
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

  /* -------- the table -------- */
  .table-box {
    min-width: 0;
    overflow-x: auto;
  }
  .products {
    width: 100%;
    border-collapse: collapse;
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    th,
    td {
      padding: var(--space-xs) var(--space-s);
      text-align: left;
      vertical-align: middle;
      border-bottom: 1px solid ${color.bg2};
    }
    th {
      ${font.Bold}
      font-size: 0.85rem;
      color: ${color.fgMuted};
    }
    .select,
    .more {
      width: 1%;
      padding-inline: var(--space-xs);
    }
    .picture {
      width: 64px;
    }
    .thumb {
      width: 64px;
    }
    .name a {
      ${font.Bold}
      color: ${color.fg};
      overflow-wrap: anywhere;

      &:hover {
        color: ${color.primary};
      }
    }
    .sku {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    tbody tr:hover,
    tr.selected {
      background-color: ${color.bg2};
    }
    /* an item with variants: its price and "40 across 3 variants" */
    .table-price {
      ${font.Regular}
      font-size: 1rem;
      white-space: nowrap;
    }
    .variant-stock {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-variant-numeric: tabular-nums;

      a {
        color: ${color.primary};
        font-size: 0.85rem;
      }
    }
    .tone.low {
      color: ${color.orange};
    }
    .tone.out {
      color: ${color.red};
    }
  }

  .chip {
    ${font.Bold}
    padding: 2px var(--space-s);
    font-size: 0.8rem;
    white-space: nowrap;
    border: 1px solid ${color.green};
    color: ${color.green};

    /* the yellow is too light for text on the light background: the
       border carries it */
    &.draft {
      border-color: ${color.yellow};
      color: ${color.fg};
    }
    &.archived {
      border-color: ${color.fgMuted};
      color: ${color.fgMuted};
    }
  }

  /* phones: the search takes its own line, the filters share one */
  ${media.phone} {
    .filters .MuiTextField-root {
      flex: 1 1 8rem;
      min-width: 0;
    }
    .search {
      flex-basis: 100%;
    }
  }

  /* Below 1024 px (the sidebar takes 200 of them) the ten columns don't
     fit: each row becomes a card, its cells labelled. */
  ${media.narrow} {
    .products {
      background: none;
      border: 0;

      thead tr {
        display: flex;
        align-items: center;
        border-bottom: 1px solid ${color.bg2};
      }
      thead th:not(.select) {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
      }
      thead th.select {
        border: 0;
      }
      thead th.select::after {
        content: "Select all";
        ${font.Regular}
      }
      tbody {
        display: flex;
        flex-direction: column;
        gap: var(--space-s);
        margin-top: var(--space-s);
      }
      tbody tr {
        display: grid;
        grid-template-columns: auto 64px minmax(0, 1fr) auto;
        grid-template-areas: "select picture name more";
        align-items: center;
        gap: var(--space-xs) var(--space-s);
        padding: var(--space-s);
        background-color: ${color.bg1};
        border: 1px solid ${color.bg2};
      }
      tbody tr.selected {
        border-color: ${color.primary};
      }
      td {
        padding: 0;
        border: 0;
        min-width: 0;
      }
      td.select {
        grid-area: select;
      }
      td.picture {
        grid-area: picture;
      }
      td.name {
        grid-area: name;
      }
      td.more {
        grid-area: more;
      }
      td[data-label] {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-s);
        grid-column: 1 / -1;
        padding-top: var(--space-xs);
        border-top: 1px solid ${color.bg2};
        text-align: left;
      }
      td[data-label]::before {
        content: attr(data-label);
        font-size: 0.85rem;
        color: ${color.fgMuted};
      }
    }
  }
`;

export default ProductsPage;
