import { useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import { Button } from "@mui/material";
import FocusFirstError from "../../components/form/FocusFirstError";
import TextFiled from "../../components/form/TextField";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { renameBuyer } from "../../features/accountsSlice";
import { selectActiveBuyer } from "../../features/selectors";
import useAuth from "../../hooks/useAuth";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import { color } from "../../styles/tokens";
import { formatDay } from "../../utils/formatWhen";
import { nameRule } from "../../utils/validation";

// for focus after a failed submit
const FIELD_ORDER = ["name"];

// The buyer's name, under the same rule as sign-up: the buyer may keep
// their own name, but not take another buyer's.
const Profile = () => {
  useDocumentTitle("Your profile");
  const dispatch = useAppDispatch();
  const buyer = useAppSelector(selectActiveBuyer);
  const { isNameTaken } = useAuth();
  const { showNotification } = useNotification();
  const formRef = useRef<HTMLFormElement>(null);

  if (!buyer) return null;
  const buyerId = buyer.id;
  const validationSchema = yup.object({
    name: nameRule((name) => isNameTaken(name, buyerId)),
  });

  return (
    <Holder>
      <h2>Your profile</h2>
      <p className="since">Member since {formatDay(buyer.createdAt)}</p>
      <Formik
        initialValues={{ name: buyer.name }}
        enableReinitialize
        validationSchema={validationSchema}
        onSubmit={({ name }) => {
          dispatch(renameBuyer({ buyerId, name }));
          showNotification({ message: "Profile saved" });
        }}
      >
        <Form className="form" noValidate ref={formRef}>
          <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
          <TextFiled name="name" label="Name" autoComplete="name" />
          <Button variant="contained" type="submit" className="save">
            Save
          </Button>
        </Form>
      </Formik>
    </Holder>
  );
};

const Holder = styled.section`
  h2 {
    margin-top: 0;
  }

  .since {
    margin: 0 0 var(--space-l);
    color: ${color.fgMuted};
  }

  .form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-m);
    max-width: 420px;
  }
`;

export default Profile;
