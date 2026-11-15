import { useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Form, Formik, FormikConfig } from "formik";
import * as yup from "yup";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import FocusFirstError from "../components/form/FocusFirstError";
import TextFiled from "../components/form/TextField";
import AccountPicker from "../components/AccountPicker";
import EmptyState from "../components/EmptyState";
import useAuth, { SignUpFields } from "../hooks/useAuth";
import useSide from "../hooks/useSide";
import { color } from "../styles/tokens";
import font from "../styles/font";
import useDocumentTitle from "../hooks/useDocumentTitle";
import {
  cityRule,
  line1Rule,
  line2Rule,
  nameRule,
  phoneRule,
  zipCodeRule,
} from "../utils/validation";

const initialValues: SignUpFields = {
  userName: "",
  address: "",
  optAddress: "",
  city: "",
  zipCode: "",
  phoneNum: "",
};

// the order the fields appear in, for focus after a failed submit
const FIELD_ORDER: (keyof SignUpFields)[] = [
  "userName", "address", "optAddress", "city", "zipCode", "phoneNum",
];

// the name must be new, so the schema is built with the current accounts
const getValidationSchema = (isNameTaken: (userName: string) => boolean) =>
  yup.object({
    userName: nameRule(isNameTaken),
    address: line1Rule,
    optAddress: line2Rule,
    city: cityRule,
    zipCode: zipCodeRule,
    phoneNum: phoneRule,
  });

//------------------
// JSX
//------------------
const SignUp = () => {
  useDocumentTitle("Create an account");
  const {
    isSignedIn,
    activeName,
    carryText,
    signUp,
    isNameTaken,
    logIn,
    logOut,
  } = useAuth();
  const { homePath, signUpPath } = useSide();
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef<HTMLFormElement>(null);

  // back to the page they came from, or this side's home
  const from = (location.state as { from?: string } | null)?.from;
  const backTo = from && from !== signUpPath ? from : homePath;

  const handleSubmit = (values: SignUpFields) => {
    signUp(values);
    navigate(backTo, { replace: true });
  };
  const handlePick = (accountId: string) => {
    logIn(accountId);
    navigate(backTo, { replace: true });
  };

  const FormProps: FormikConfig<SignUpFields> = {
    initialValues,
    validationSchema: getValidationSchema(isNameTaken),
    onSubmit: handleSubmit,
  };

  if (isSignedIn)
    return (
      <Holder>
        <h2>Create an account</h2>
        <EmptyState
          icon={<PersonOutlineIcon />}
          title={`You're logged in as ${activeName}`}
          text="Log out first if you want to create another account."
        >
          <Button variant="contained" component={Link} to={homePath}>
            Browse the shop
          </Button>
          <Button variant="outlined" onClick={logOut}>
            Log out
          </Button>
        </EmptyState>
      </Holder>
    );

  return (
    <Holder>
      <h2>Create an account</h2>
      <p className="intro">
        Your cart and orders are kept under your name. This is a demo store:
        there's no password, and everything stays in this browser.
      </p>

      <div className="columns">
        <Formik {...FormProps}>
          <Form className="form" noValidate ref={formRef}>
            <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
            {carryText && (
              <p className="carry">
                <ShoppingCartOutlinedIcon aria-hidden="true" />
                {carryText}
              </p>
            )}
            <TextFiled name="userName" label="Name" autoComplete="username" />
            <TextFiled
              name="address"
              label="Delivery address"
              autoComplete="address-line1"
            />
            <TextFiled
              name="optAddress"
              label="Apartment, floor (optional)"
              autoComplete="address-line2"
            />
            <TextFiled name="city" label="City" autoComplete="address-level2" />
            <div className="row">
              <TextFiled
                name="zipCode"
                label="ZIP code"
                autoComplete="postal-code"
              />
              <TextFiled
                name="phoneNum"
                label="Phone"
                type="tel"
                autoComplete="tel"
              />
            </div>
            <Button
              variant="contained"
              size="large"
              type="submit"
              className="submit-button"
            >
              Create account
            </Button>
          </Form>
        </Formik>

        <aside className="demo" aria-labelledby="demo-title">
          <h3 id="demo-title">Or use a demo account</h3>
          <AccountPicker onPick={handlePick} />
        </aside>
      </div>
    </Holder>
  );
};

//------------------
// Styled component
//------------------
const Holder = styled.div`
  .intro {
    margin: 0 0 var(--space-l);
    max-width: 640px;
    color: ${color.fgMuted};
  }

  .columns {
    display: grid;
    grid-template-columns: minmax(0, 560px) 300px;
    align-items: start;
    gap: var(--space-xl);
  }

  .form {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
  }

  .carry {
    display: flex;
    align-items: center;
    gap: var(--space-s);
    margin: 0;
    padding: var(--space-s) var(--space-m);
    background-color: ${color.bg2};
    font-size: 0.9rem;
    .MuiSvgIcon-root {
      color: ${color.primary};
    }
  }

  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-m);
  }

  .submit-button {
    align-self: flex-start;
  }

  .demo {
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    h3 {
      ${font.Bold}
      margin: 0 0 var(--space-m);
      font-size: 1rem;
    }
  }

  /* tablets and phones: the demo accounts go under the form */
  @media (max-width: 959px) {
    .columns {
      grid-template-columns: minmax(0, 560px);
    }
  }

  @media (max-width: 599px) {
    .row {
      grid-template-columns: 1fr;
    }
    .submit-button {
      align-self: stretch;
    }
    .demo {
      padding: var(--space-m);
    }
  }
`;

export default SignUp;
