import { Box, Typography, TextField, Button, Stack } from "@mui/material";
import { useEffect, useState } from "react";

const ZOHO = window.ZOHO;

function App() {
  const [initialized, setInitialized] = useState(false);
  const [entity, setEntity] = useState(null);
  const [entityId, setEntityId] = useState(null);
  const [recordData, setRecordData] = useState(null);
  const [description, setDescription] = useState("");
  const [lockedFirstLine, setLockedFirstLine] = useState("");

  useEffect(() => {
    ZOHO.embeddedApp.on("PageLoad", function (data) {
      setInitialized(true);
      if (data?.ButtonPosition === "DetailView") {
        setEntity(data?.Entity);
        setEntityId(data?.EntityId?.[0]);
      } else {
        setEntity(data?.Entity);
        setEntityId(data?.EntityId);
      }
    });

    ZOHO.embeddedApp.init();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      if (!entity || !entityId) return;

      const recordData = await ZOHO.CRM.API.getRecord({
        Entity: entity,
        approved: "both",
        RecordID: entityId,
      });
      const record = recordData?.data?.[0];
      setRecordData(record);

      const initialDesc =
        record?.Offer_Description ?? record?.Description ?? "";

      setDescription(initialDesc);

      const firstLine = initialDesc.split("\n")[0] || "";
      setLockedFirstLine(firstLine);
    };

    fetchData();
  }, [initialized, entity, entityId]);

  const handleChange = (e) => {
    const newValue = e.target.value;

    // Ensure first line remains locked
    if (!newValue.startsWith(lockedFirstLine)) {
      const afterFirstLine = newValue.split("\n").slice(1).join("\n");
      setDescription(lockedFirstLine + "\n" + afterFirstLine);
      return;
    }

    setDescription(newValue);
  };

  const handleSubmit = async () => {
    // Split into first line and the rest
    const [firstLine, ...restLines] = description.split("\n");

    // Join rest of lines and trim to handle random extra line breaks
    const restText = restLines.join("\n").replace(/^\n+/, "");

    // Always ensure exactly two line breaks between first line and rest
    let finalDescription = restText
      ? `${firstLine}\n\n${restText.trim()}`
      : `${firstLine}\n\n`;

    console.log("Submitted Description:", JSON.stringify(finalDescription));

    // 🟢 STEP 1: Update Offer_Description in CRM record first
    const updateResp = await ZOHO.CRM.API.updateRecord({
      Entity: entity,
      APIData: { id: entityId, Offer_Description: finalDescription },
    });
    console.log(updateResp);

    // 🟣 STEP 3: Call the Deluge function with cleaned finalDescription
    const func_name = "update_bulk_records_widget";
    const req_data = {
      arguments: JSON.stringify({
        data: {
          fieldValue: finalDescription,
          recordData: recordData,
        },
      }),
    };

    const functionResp = await ZOHO.CRM.FUNCTIONS.execute(func_name, req_data);
    if (functionResp?.code === "success") {
      ZOHO.CRM.UI.Popup.closeReload();
    }
  };

  if (!recordData) return null;

  return (
    <Box sx={{ width: "100%" }}>
      <Box sx={{ width: "90%", mx: "auto", mt: 2, mb: 2 }}>
        <Typography
          sx={{
            textAlign: "center",
            fontSize: "1.5rem",
            fontWeight: "bold",
            mb: 2,
          }}
        >
          Description Editor
        </Typography>

        <Typography
          sx={{ fontSize: "0.8rem", fontWeight: "bold" }}
          color="error"
        >
          *** Please never try to edit the first line of the text below.
        </Typography>

        <Typography
          sx={{ fontSize: "0.8rem", fontWeight: "bold" }}
          color="warning"
        >
          *** Please remember that ALL records who have “enabled for quotes” set
          to true, will be updated with the modified text as well.
        </Typography>

        <TextField
          label="Description"
          multiline
          fullWidth
          minRows={18}
          value={description}
          onChange={handleChange}
          placeholder="Enter your detailed description here..."
          variant="outlined"
          sx={{ mt: 3 }}
        />

        <Stack
          direction="row"
          spacing={2}
          justifyContent="center"
          sx={{ mt: 3 }}
        >
          <Button
            variant="outlined"
            color="secondary"
            onClick={() => ZOHO.CRM.UI.Popup.close()}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="primary"
            onClick={handleSubmit}
            disabled={!description.trim()}
          >
            Submit
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}

export default App;
