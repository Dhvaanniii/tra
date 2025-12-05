import { useState, useEffect } from "react";
import { ShoppingCart, Plus } from "lucide-react";
import { AMC, SchemeType, Scheme, Transaction } from "../../lib/types";
import { useAuth } from "../../contexts/AuthContext";
import "../../styles/dashboard.css";
import { SearchableSelect } from "../common/SearchableSelect";

const TRANSACTION_TYPES = ["Purchase", "Redemption", "Switch", "X-SIP"];
const FREQUENCIES = ["Daily", "Fortnightly", "Monthly", "Quarterly", "Yearly"];
const MANDATE_IDS = ["MANDATE-001", "MANDATE-002", "MANDATE-003"];
const SIP_DAYS = Array.from({ length: 31 }, (_, idx) => String(idx + 1));
const API_URL = "http://localhost:5000/api";

type FormState = {
  transaction_type: string;
  amc_id: string;
  type_id: string;
  scheme_code: string;
  scheme_to_code: string;
  amount: string;
  units: string;
  folio_no: string;
  all_units: boolean;
  comment: string;
  frequency: string;
  sip_day: string;
  start_date: string;
  mandate_id: string;
};

const getDefaultStartDate = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split("T")[0];
};

const createInitialFormState = (): FormState => ({
  transaction_type: "Purchase",
  amc_id: "",
  type_id: "",
  scheme_code: "",
  scheme_to_code: "",
  amount: "",
  units: "",
  folio_no: "",
  all_units: false,
  comment: "",
  frequency: FREQUENCIES[2],
  sip_day: "1",
  start_date: getDefaultStartDate(),
  mandate_id: MANDATE_IDS[0],
});

// Transaction form component
export function TransactionForm({ onAddToCart }: { onAddToCart: () => void }) {
  const { client } = useAuth();
  const [amcList, setAmcList] = useState<AMC[]>([]);
  const [schemeTypes, setSchemeTypes] = useState<SchemeType[]>([]);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [filteredSchemes, setFilteredSchemes] = useState<Scheme[]>([]);
  const [folioOptions, setFolioOptions] = useState<{ label: string; value: string }[]>([]);
  const [manualFolio, setManualFolio] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState<FormState>(createInitialFormState);

  // Load master data on mount
  useEffect(() => {
    loadMasterData();
    loadFolioOptions();
  }, []);

  // Filter schemes when AMC or type changes
  useEffect(() => {
    filterSchemes();
  }, [formData.amc_id, formData.type_id, schemes]);

  // Load schemes and extract AMC/types
  const loadMasterData = async () => {
    try {
      const res = await fetch(`${API_URL}/schemes`);
      if (!res.ok) throw new Error("Failed to load schemes");
      const data: Scheme[] = await res.json();
      setSchemes(data);

      const amcMap = new Map<string, AMC>();
      const typeMap = new Map<string, SchemeType>();
      data.forEach((s) => {
        if (!amcMap.has(s.amc)) {
          amcMap.set(s.amc, { id: s.amc, amc_name: s.amc, is_active: true } as AMC);
        }
        if (!typeMap.has(s.type)) {
          typeMap.set(s.type, { id: s.type, type_name: s.type, is_active: true } as SchemeType);
        }
      });
      setAmcList(Array.from(amcMap.values()));
      setSchemeTypes(Array.from(typeMap.values()));
    } catch (err) {
      console.error("Error loading master data:", err);
    }
  };

  const loadFolioOptions = async () => {
    try {
      const token = localStorage.getItem("auth_token");
      const res = await fetch(`${API_URL}/transactions`, {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });
      if (!res.ok) throw new Error("Failed to load folios");
      const data: Transaction[] = await res.json();
      const folios = Array.from(new Set(data.map((t) => t.folio_no).filter((folio): folio is string => Boolean(folio))));
      setFolioOptions(folios.map((folio) => ({ label: folio, value: folio })));
    } catch (err) {
      console.error("Error loading folios:", err);
    }
  };

  // Filter schemes based on selected AMC and type
  const filterSchemes = () => {
    let filtered = schemes;
    if (formData.amc_id) filtered = filtered.filter((s) => s.amc === formData.amc_id);
    if (formData.type_id) filtered = filtered.filter((s) => s.type === formData.type_id);
    setFilteredSchemes(filtered);
  };

  const transactionTypeOptions = TRANSACTION_TYPES.map((type) => ({ label: type, value: type }));
  const amcOptions = [{ label: "All AMCs", value: "" }, ...amcList.sort((a, b) => a.amc_name.localeCompare(b.amc_name)).map((amc) => ({
    label: amc.amc_name,
    value: amc.id,
  }))];
  const schemeTypeOptions = [{ label: "All Types", value: "" }, ...schemeTypes.sort((a, b) => a.type_name.localeCompare(b.type_name)).map((type) => ({
    label: type.type_name,
    value: type.id,
  }))];
  const schemeOptions = filteredSchemes
    .sort((a, b) => a.s_name.localeCompare(b.s_name))
    .map((scheme) => ({ label: scheme.s_name, value: scheme.s_code }));

  const selectedScheme = schemes.find((scheme) => scheme.s_code === formData.scheme_code);
  const schemeToOptions =
    selectedScheme
      ? schemes
          .filter((scheme) => scheme.amc === selectedScheme.amc && scheme.s_code !== selectedScheme.s_code)
          .sort((a, b) => a.s_name.localeCompare(b.s_name))
          .map((scheme) => ({ label: scheme.s_name, value: scheme.s_code }))
      : [];

  const isPurchase = formData.transaction_type === "Purchase";
  const isRedemption = formData.transaction_type === "Redemption";
  const isSwitch = formData.transaction_type === "Switch";
  const isXSIP = formData.transaction_type === "X-SIP";
  const requiresExclusiveAmountOrUnits = isRedemption || isSwitch;
  const showAllUnitsToggle = isRedemption || isSwitch;
  const disableAmountInput = (showAllUnitsToggle && formData.all_units) || (requiresExclusiveAmountOrUnits && !!formData.units);
  const disableUnitsInput = isPurchase || (showAllUnitsToggle && formData.all_units) || (requiresExclusiveAmountOrUnits && !!formData.amount);

  const handleBasicChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleTransactionTypeChange = (value: string) => {
    setManualFolio(false);
    setFormData((prev) => ({
      ...prev,
      transaction_type: value,
      amount: "",
      units: "",
      all_units: false,
      scheme_to_code: "",
      ...(value === "X-SIP"
        ? {
            frequency: FREQUENCIES[2],
            sip_day: "1",
            start_date: getDefaultStartDate(),
            mandate_id: MANDATE_IDS[0],
          }
        : {}),
    }));
  };

  const handleAmountChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      amount: value,
      units: requiresExclusiveAmountOrUnits && value ? "" : prev.units,
    }));
  };

  const handleUnitsChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      units: value,
      amount: (requiresExclusiveAmountOrUnits && value) || isPurchase ? "" : prev.amount,
    }));
  };

  const handleAllUnitsChange = (checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      all_units: checked,
      amount: checked ? "" : prev.amount,
      units: checked ? "" : prev.units,
    }));
  };

  const handleManualFolioToggle = (checked: boolean) => {
    setManualFolio(checked);
    setFormData((prev) => ({ ...prev, folio_no: "" }));
  };

  const buildComment = () => {
    let details = "";
    if (isSwitch && formData.scheme_to_code) {
      const schemeTo = schemes.find((scheme) => scheme.s_code === formData.scheme_to_code);
      details = `Switch to ${schemeTo?.s_name || formData.scheme_to_code}`;
    }
    if (isXSIP) {
      details = `SIP ${formData.frequency}, Day ${formData.sip_day}, Start ${formData.start_date}, Mandate ${formData.mandate_id}`;
    }
    if (!details) return formData.comment;
    return formData.comment ? `${formData.comment} | ${details}` : details;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!client) {
      setError("Client data not found");
      setLoading(false);
      return;
    }

    if (!formData.transaction_type) {
      setError("Please select a transaction type");
      setLoading(false);
      return;
    }

    if (!formData.scheme_code) {
      setError("Please select a scheme");
      setLoading(false);
      return;
    }

    if (!formData.folio_no && !manualFolio) {
      setError("Please select a folio number or enable manual entry");
      setLoading(false);
      return;
    }

    if (!formData.folio_no && manualFolio) {
      setError("Please enter a folio number");
      setLoading(false);
      return;
    }

    const amountValue = parseFloat(formData.amount) || 0;
    const unitsValue = parseFloat(formData.units) || 0;

    if (isPurchase && amountValue <= 0) {
      setError("Purchase transactions allow amount mode only. Enter a valid amount.");
      setLoading(false);
      return;
    }

    if (requiresExclusiveAmountOrUnits && !formData.all_units) {
      const hasAmount = amountValue > 0;
      const hasUnits = unitsValue > 0;
      if ((hasAmount && hasUnits) || (!hasAmount && !hasUnits)) {
        setError("For Redemption/Switch enter either Amount or Units (only one is allowed).");
        setLoading(false);
        return;
      }
    }

    if (isSwitch && !formData.scheme_to_code) {
      setError("Please select the scheme to switch into.");
      setLoading(false);
      return;
    }

    if (isXSIP && amountValue <= 0) {
      setError("Please enter a valid SIP amount.");
      setLoading(false);
      return;
    }

    try {
      const token = localStorage.getItem("auth_token");
      const res = await fetch(`${API_URL}/cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({
          transaction_type: formData.transaction_type,
          scheme_code: formData.scheme_code,
          scheme_to_code: formData.scheme_to_code || null,
          amount: amountValue,
          units: formData.all_units ? 0 : unitsValue,
          folio_no: formData.folio_no,
          all_units: formData.all_units,
          comment: buildComment(),
          frequency: isXSIP ? formData.frequency : undefined,
          sip_day: isXSIP ? formData.sip_day : undefined,
          start_date: isXSIP ? formData.start_date : undefined,
          mandate_id: isXSIP ? formData.mandate_id : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error adding to cart");

      setFormData(createInitialFormState());
      setManualFolio(false);
      onAddToCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error adding to cart");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-card">
      <div className="card-header">
        <Plus className="card-header-icon" />
        <h2 className="card-title">New Transaction</h2>
      </div>

      {error && <div className="card-error">{error}</div>}

      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-row two">
          <SearchableSelect
            label="Transaction Type"
            placeholder="Search transaction type..."
            options={transactionTypeOptions}
            value={formData.transaction_type}
            onChange={handleTransactionTypeChange}
            required
          />
          
          {(isSwitch || isRedemption) && (
            <>
              <SearchableSelect
                label="AMC"
                placeholder="Search AMC..."
                options={amcOptions}
                value={formData.amc_id}
                onChange={(value) => setFormData((prev) => ({ ...prev, amc_id: value }))}
              />
              <SearchableSelect
                label="Scheme Type"
                placeholder="Search scheme type..."
                options={schemeTypeOptions}
                value={formData.type_id}
                onChange={(value) => setFormData((prev) => ({ ...prev, type_id: value }))}
              />
            </>
          )}
          
          <SearchableSelect
            label="Scheme From"
            placeholder="Search scheme..."
            options={schemeOptions}
            value={formData.scheme_code}
            onChange={(value) => setFormData((prev) => ({ ...prev, scheme_code: value, scheme_to_code: "" }))}
            required
          />
        </div>

        {isSwitch && formData.scheme_code && (
          <div className="form-row two">
            <SearchableSelect
              label="Scheme To"
              placeholder="Search scheme to..."
              options={schemeToOptions}
              value={formData.scheme_to_code}
              onChange={(value) => setFormData((prev) => ({ ...prev, scheme_to_code: value }))}
              required
            />
          </div>
        )}

        <div className="form-row two">
          <div className="form-field">
            <label>Amount</label>
            <input
              type="number"
              name="amount"
              value={formData.amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              step="0.01"
              placeholder="0.00"
              disabled={disableAmountInput}
            />
            {isPurchase && <span className="field-hint">Purchase supports amount mode only.</span>}
            {requiresExclusiveAmountOrUnits && <span className="field-hint">Enter amount or units (not both).</span>}
          </div>

          {!isPurchase && (
            <div className="form-field">
              <label>Units</label>
              <input
                type="number"
                name="units"
                value={formData.units}
                onChange={(e) => handleUnitsChange(e.target.value)}
                step="0.0001"
                placeholder="0.0000"
                disabled={disableUnitsInput}
              />
            </div>
          )}

          {(isRedemption || isSwitch) && (
            <div className="form-field">
              <label>Folio No</label>
              {manualFolio ? (
                <input
                  type="text"
                  name="folio_no"
                  value={formData.folio_no}
                  onChange={(e) => setFormData((prev) => ({ ...prev, folio_no: e.target.value }))}
                  placeholder="Enter folio number"
                />
              ) : (
                <SearchableSelect
                  label=""
                  placeholder={folioOptions.length ? "Search folio..." : "No folios found"}
                  options={folioOptions}
                  value={formData.folio_no}
                  onChange={(value) => setFormData((prev) => ({ ...prev, folio_no: value }))}
                  disabled={folioOptions.length === 0}
                />
              )}
              <label className="inline-checkbox">
                <input type="checkbox" checked={manualFolio} onChange={(e) => handleManualFolioToggle(e.target.checked)} />
                Enter manually
              </label>
            </div>
          )}

          {showAllUnitsToggle && (
            <div className="form-checkbox vertical">
              <input type="checkbox" checked={formData.all_units} onChange={(e) => handleAllUnitsChange(e.target.checked)} />
              <label>All Units</label>
              <span className="field-hint">Clears and locks Amount & Units.</span>
            </div>
          )}
        </div>

        {isXSIP && (
          <div className="form-row two">
            <div className="form-field">
              <label>Frequency</label>
              <select name="frequency" value={formData.frequency} onChange={handleBasicChange}>
                {FREQUENCIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>SIP Day</label>
              <select name="sip_day" value={formData.sip_day} onChange={handleBasicChange}>
                {SIP_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Start Date</label>
              <input type="date" name="start_date" value={formData.start_date} min={getDefaultStartDate()} onChange={handleBasicChange} />
            </div>
            <div className="form-field">
              <label>Mandate ID</label>
              <select name="mandate_id" value={formData.mandate_id} onChange={handleBasicChange}>
                {MANDATE_IDS.map((mandate) => (
                  <option key={mandate} value={mandate}>
                    {mandate}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="form-field">
          <label>Comment</label>
          <textarea name="comment" value={formData.comment} onChange={handleBasicChange} rows={2} placeholder="Add any comments..." />
        </div>

        <button type="submit" disabled={loading} className="primary-button full-width">
          <ShoppingCart className="w-5 h-5" style={{ marginRight: "0.5rem" }} />
          {loading ? "Adding..." : "Add to Cart"}
        </button>
      </form>
    </div>
  );
}
