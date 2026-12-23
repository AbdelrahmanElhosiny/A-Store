import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Form, Formik } from "formik";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as yup from "yup";
import { useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import QuickEditCell from "../../../pages/Seller/Products/QuickEditCell";
import { LocationProbe } from "../../../test/LocationProbe";
import { renderWithStore } from "../../../test/renderWithStore";
import TextField from "../../form/TextField";
import HeaderSearch from "../../header/HeaderSearch";
import FormikTourForm from "../FormikTourForm";
import { TourFormApi, useTourForm, useTourFormApi } from "../tourForms";

afterEach(cleanup);

// what the tour's card has in hand: null when no such form is on the screen
let api: TourFormApi | null = null;
const Reader: React.FC<{ id: string | null }> = ({ id }) => {
  api = useTourFormApi(id);
  return null;
};
const tour = () => {
  if (!api) throw new Error("the form isn't registered");
  return api;
};
const fill = (values: Record<string, unknown>) => act(async () => tour().fill(values));

describe("a Formik form", () => {
  const schema = yup.object({
    name: yup.string().trim().required("Enter a name").max(5, "5 characters at most"),
    description: yup.string().trim().required("Enter a description"),
    stars: yup.number().nullable(),
  });
  const onSubmit = vi.fn();
  const Sample = () => (
    <Formik
      initialValues={{ name: "", description: "", stars: null as number | null }}
      validationSchema={schema}
      onSubmit={onSubmit}
    >
      <Form noValidate>
        <FormikTourForm id="sample" />
        <TextField name="name" label="Name" />
        <TextField name="description" label="Description" />
        <button type="submit">Save</button>
      </Form>
    </Formik>
  );
  const name = () => screen.getByLabelText("Name");

  it("fills a field and its error clears", async () => {
    render(<><Sample /><Reader id="sample" /></>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    await fill({ name: "Nile" });
    expect(name()).toHaveValue("Nile");
    await waitFor(() => expect(screen.queryByText("Enter a name")).toBeNull());
    // only what was asked for
    expect(screen.getByText("Enter a description")).toBeInTheDocument();
  });

  it("is ready once the fields are filled in without errors", async () => {
    render(<><Sample /><Reader id="sample" /></>);
    const fields = ["name", "description"];
    expect(tour().isReady(fields)).toBe(false);
    expect(tour().isReady([])).toBe(true);
    await fill({ name: "Too long", description: "A watch" });
    await waitFor(() => expect(tour().isReady(["description"])).toBe(true));
    expect(tour().isReady(fields)).toBe(false);
    await fill({ name: "Nile" });
    await waitFor(() => expect(tour().isReady(fields)).toBe(true));
    // spaces only, and nothing picked, are both empty
    await fill({ name: "  " });
    expect(tour().isReady(["name"])).toBe(false);
    expect(tour().isReady(["stars"])).toBe(false);
    await fill({ stars: 5 });
    expect(tour().isReady(["stars"])).toBe(true);
  });

  it("has failed once a save was refused, also while it's being put right", async () => {
    render(<><Sample /><Reader id="sample" /></>);
    expect(tour().hasFailed()).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(tour().hasFailed()).toBe(true));
    expect(onSubmit).not.toHaveBeenCalled();
    await fill({ name: "Nile", description: "A watch" });
    expect(tour().hasFailed()).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(tour().hasFailed()).toBe(false);
  });

  it("sends itself when told to, once it's right", async () => {
    onSubmit.mockClear();
    render(<><Sample /><Reader id="sample" /></>);
    expect(tour().hasTyped?.()).toBe(false);
    await act(async () => tour().submit?.());
    expect(onSubmit).not.toHaveBeenCalled();
    await fill({ name: "Nile", description: "A watch" });
    expect(tour().hasTyped?.()).toBe(true);
    await act(async () => tour().submit?.());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("is only there while it's mounted", () => {
    const { rerender } = render(<><Reader id="sample" /></>);
    expect(api).toBeNull();
    rerender(<><Reader id="sample" /><Sample /></>);
    expect(api).not.toBeNull();
    rerender(<><Reader id={null} /><Sample /></>);
    expect(api).toBeNull();
    rerender(<><Reader id="sample" /></>);
    expect(api).toBeNull();
  });
});

it("a form that took the id over keeps it when the one before it changes", () => {
  const Sample: React.FC<{ api: TourFormApi }> = (props) => {
    useTourForm("sample", props.api);
    return null;
  };
  const makeApi = () => ({ fill: vi.fn(), isReady: () => true, hasFailed: () => false });
  const [first, second] = [makeApi(), makeApi()];
  const show = (...apis: TourFormApi[]) => <><Reader id="sample" />{apis.map((one, i) => <Sample key={i} api={one} />)}</>;
  const { rerender } = render(show(first, second));
  expect(api).toBe(second);
  rerender(show(makeApi(), second));
  expect(api).toBe(second);
  // and its own changes count
  const third = makeApi();
  rerender(show(first, third));
  expect(api).toBe(third);
  rerender(show(first));
  expect(api).toBeNull();
});

describe("the search box", () => {
  it("takes the text without searching", async () => {
    renderWithStore(<><HeaderSearch mode="buyer" /><Reader id="search" /><LocationProbe /></>);
    expect(tour().isReady(["query"])).toBe(false);
    await fill({ query: "Nile dress watch" });
    expect(screen.getByRole("searchbox")).toHaveValue("Nile dress watch");
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
    expect(tour().isReady(["query"])).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByTestId("location")).toHaveTextContent(ROUTES.search("Nile dress watch"));
  });

  it("searches when told to, and knows when something new is typed", async () => {
    renderWithStore(<><HeaderSearch mode="buyer" /><Reader id="search" /><LocationProbe /></>);
    expect(tour().hasTyped?.()).toBe(false);
    await fill({ query: "Nile dress watch" });
    expect(tour().hasTyped?.()).toBe(true);
    act(() => tour().submit?.());
    expect(screen.getByTestId("location")).toHaveTextContent(ROUTES.search("Nile dress watch"));
    expect(tour().hasTyped?.()).toBe(false);
  });

  it("isn't the seller centre's", () => {
    renderWithStore(<><HeaderSearch mode="seller" /><Reader id="search" /></>, { route: ROUTES.seller });
    expect(api).toBeNull();
  });
});

describe("a price cell", () => {
  const ID = "item-tt-smart-watch";
  const Cells = () => {
    const item = useAppSelector((state) => state.items.find(({ id }) => id === ID))!;
    return (
      <>
        <QuickEditCell item={item} field="price" />
        <QuickEditCell item={item} field="stockNum" />
        <button type="button" onClick={() => tour().fill({ price: "12.5" })}>Fill form</button>
        <Reader id={`price:${ID}`} />
      </>
    );
  };
  const renderCells = () => {
    const { store } = renderWithStore(<Cells />, { route: ROUTES.sellerProducts });
    const item = () => store.getState().items.find(({ id }) => id === ID)!;
    return { item, before: item(), cell: screen.getByLabelText(/^Price/) as HTMLInputElement };
  };

  // the visitor's own press: the cell had the focus, and the button takes it
  it("shows the filled price, leaves the focus alone and saves on Enter only", async () => {
    const { item, before, cell } = renderCells();
    await userEvent.click(cell);
    await userEvent.click(screen.getByRole("button", { name: "Fill form" }));
    expect(cell).toHaveValue("12.5");
    expect(screen.getByRole("button", { name: "Fill form" })).toHaveFocus();
    expect(cell).toBeInTheDocument();
    expect(item()).toBe(before);
    expect(tour().isReady(["price"])).toBe(true);
    await userEvent.type(cell, "{Enter}");
    expect(item().price).toBe(12.5);
    expect(item().stockNum).toBe(before.stockNum);
  });

  it("isn't ready with the price it has, and saves a new one when told to", async () => {
    const { item, before } = renderCells();
    expect(tour().isReady(["price"])).toBe(false);
    expect(tour().hasTyped?.()).toBe(false);
    await fill({ price: "12.5" });
    expect(tour().hasTyped?.()).toBe(true);
    expect(item()).toBe(before);
    act(() => tour().submit?.());
    expect(item().price).toBe(12.5);
    expect(tour().hasTyped?.()).toBe(false);
  });

  it("says when a price was refused", async () => {
    const { item, before, cell } = renderCells();
    await userEvent.clear(cell);
    expect(tour().isReady(["price"])).toBe(false);
    expect(tour().hasFailed()).toBe(false);
    fireEvent.keyDown(cell, { key: "Enter" });
    await waitFor(() => expect(tour().hasFailed()).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Fill form" }));
    await waitFor(() => expect(tour().hasFailed()).toBe(false));
    expect(cell).toHaveValue("12.5");
    expect(item()).toBe(before);
  });
});
