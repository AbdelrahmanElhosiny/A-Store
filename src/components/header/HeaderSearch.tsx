import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styled from "@emotion/styled";
import { IconButton } from "@mui/material";
import Search from "@mui/icons-material/Search";
import { CATEGORIES, CategoryId } from "../../constant/categories";
import { ROUTES } from "../../constant/routes";
import { color } from "../../styles/tokens";
import { media } from "../../styles/breakpoints";
import { useTourForm } from "../tour/tourForms";
import { SearchScope, sellerSearchPath, storeSearchPath } from "./searchPaths";

// The category the current page is about: /c/<id> or /search?category=<id>.
const routeCategory = (pathname: string, search: string): CategoryId | null => {
  const path = pathname.toLowerCase().replace(/\/+$/, "");
  const param = path === ROUTES.search() ? new URLSearchParams(search).get("category") : null;
  return CATEGORIES.find(({ id }) => ROUTES.category(id) === path || id === param)?.id ?? null;
};

// What the page's address says was searched for
const routeQuery = (pathname: string, search: string): string => {
  const onSearch = pathname.toLowerCase().replace(/\/+$/, "") === ROUTES.search();
  return onSearch ? new URLSearchParams(search).get("q") ?? "" : "";
};

// Lets the guided tour type in the shop's search box and search
const SearchTourForm: React.FC<{
  query: string;
  hasTyped: boolean;
  isNew: boolean; // it would open another page than this one
  onSearch: () => void;
  setQuery: (query: string) => void;
  setScope: (scope: SearchScope) => void;
}> = ({ query, hasTyped, isNew, onSearch, setQuery, setScope }) => {
  const latestSearch = useRef(onSearch);
  useEffect(() => {
    latestSearch.current = onSearch;
  });
  const api = useMemo(() => ({
    fill: (values: Record<string, unknown>) => {
      setQuery(String(values.query ?? ""));
      // a category page's own scope could leave the product out
      setScope("all");
    },
    // "change" is asked for after a search that didn't find it
    isReady: (fields: string[]) => fields.every((name) => (name === "change" ? isNew : query.trim() !== "")),
    hasFailed: () => false,
    submit: () => latestSearch.current(),
    hasTyped: () => hasTyped,
  }), [query, hasTyped, isNew, setQuery, setScope]);
  useTourForm("search", api);
  return null;
};

const HeaderSearch: React.FC<{ mode: "buyer" | "seller"; showScope?: boolean; className?: string }> = ({ mode, showScope = true, className }) => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const scopeId = useId();
  const [query, setQuery] = useState("");
  useEffect(() => setQuery(routeQuery(pathname, search)), [pathname, search]);
  const [scope, setScope] = useState<SearchScope>("all");
  // Browsers can treat a list opened with the mouse as reached by keyboard,
  // which would leave it lit after a pick.
  const [isListByMouse, setIsListByMouse] = useState(false);
  const buyer = mode === "buyer";

  // A category page sets the scope; a picked scope stays until the route
  // leaves a category page, then it resets to "all".
  const category = routeCategory(pathname, search);
  const lastCategory = useRef<CategoryId | null>(null);
  useEffect(() => {
    if (category) setScope(category);
    else if (lastCategory.current) setScope("all");
    lastCategory.current = category;
  }, [category]);

  const path = buyer ? storeSearchPath(query, showScope ? scope : "all") : sellerSearchPath(query);
  const goSearch = () => {
    if (path) navigate(path);
  };

  return (
    // named, so it stands apart from a page's own search (Orders, Products)
    <Holder role="search" aria-label="Site search" className={className}
      data-tour={buyer ? "site-search" : undefined} onSubmit={(event) => {
      event.preventDefault();
      goSearch();
    }}>
      {buyer && <SearchTourForm query={query} hasTyped={query !== routeQuery(pathname, search)}
        isNew={path !== null && path !== pathname + search} onSearch={goSearch} setQuery={setQuery} setScope={setScope} />}
      <input type="search" aria-label={buyer ? "Search A-Store" : "Search orders and products"}
        placeholder={buyer ? "Search products and stores" : "Order number, buyer or product"}
        value={query} onChange={(event) => setQuery(event.target.value)} />
      {buyer && showScope && <>
        <label htmlFor={scopeId} className="visually-hidden">Search in</label>
        <select id={scopeId} data-tour="search-scope" className={isListByMouse ? "by-mouse" : undefined} value={scope}
          onPointerDown={() => setIsListByMouse(true)}
          onKeyDown={(event) => { if (event.key !== "Escape") setIsListByMouse(false); }}
          onBlur={() => setIsListByMouse(false)}
          onChange={(event) => setScope(event.target.value as SearchScope)}>
          <option value="all">All categories</option>
          {CATEGORIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </>}
      <IconButton type="submit" aria-label="Search"><Search /></IconButton>
    </Holder>
  );
};

const Holder = styled.form`
  flex: 1;
  width: 100%;
  min-width: 0;
  max-width: 640px;
  height: 40px;
  box-sizing: border-box;
  display: flex;
  background: ${color.bg};
  border: 1px solid ${color.bg2};
  border-radius: 0;
  input, select {
    min-width: 0;
    color: ${color.fg};
    background: ${color.bg};
    font: inherit;
    border: 0;
    border-radius: 0;
    padding-inline: var(--space-s);
    /* The part in use gets a line along its bottom. A list clicked with the
       mouse doesn't, so it isn't left lit. */
    transition: box-shadow 0.16s;
    &:focus { outline: none; }
    &:focus-visible:not(.by-mouse) {
      box-shadow: inset 0 -3px ${color.yellow};
      /* seen only in forced colours, which drop the line */
      outline: 2px solid transparent;
      outline-offset: -2px;
    }
  }
  input { flex: 1; width: 0; }
  input::placeholder { color: ${color.fgMuted}; opacity: 1; }
  select { max-width: 11rem; border-left: 1px solid ${color.bg2}; }
  .MuiIconButton-root {
    flex-shrink: 0;
    color: ${color.fg};
    border-radius: 0;
    /* the hover block sits inside the box, like the theme switch's */
    border: 4px solid transparent;
    padding: 4px 6px;
    background-clip: padding-box;
    /* The background fades and the icon switches halfway. Fading both would
       make them one colour for a moment, and the icon would flash. */
    transition: background-color 0.16s linear, color 0s 0.08s;
    svg { transition: none; }
    @media (hover: hover) {
      &:hover { color: ${color.bg}; background-color: ${color.primary}; }
    }
    &.Mui-focusVisible {
      color: ${color.bg};
      background-color: ${color.primary};
      outline: 2px solid transparent;
    }
  }
  ${media.narrow} { select { max-width: 8rem; } }
  /* room to type comes first */
  ${media.smallTablet} { select { max-width: 5rem; } }
`;

export default HeaderSearch;
