export interface Client {
  c_code: string;
  c_name: string;
  email: string;
  mobile?: string;
  pan?: string;
  bank_name_1?: string;
  acc_no_1?: string;
  micr_1?: string;
  ifsc_1?: string;
  bank_name_2?: string;
  acc_no_2?: string;
  micr_2?: string;
  ifsc_2?: string;
  user_id?: number;
}

export interface AMC {
  id: string;
  amc_name: string;
  is_active: boolean;
}

export interface SchemeType {
  id: string;
  type_name: string;
  is_active: boolean;
}

export interface Scheme {
  s_code: string;
  s_name: string;
  type: string;
  amc: string;
  is_active: boolean;
  created_at?: string;
}

export interface CartItem {
  id: number;
  user_id: number;
  client_code: string;
  transaction_type: string;
  scheme_code: string;
  scheme_to_code?: string;
  amount: number;
  units: number;
  frequency?: string;
  sip_day?: number;
  start_date?: string;
  mandate_id?: string;
  folio_no?: string;
  all_units: boolean;
  comment?: string;
  created_at: string;
  scheme_name?: string;
  scheme_amc?: string;
}

export interface Transaction {
  id: number;
  user_id: number;
  client_code: string;
  transaction_type: string;
  scheme_code: string;
  scheme_to_code?: string;
  amount: number;
  units: number;
  frequency?: string;
  sip_day?: number;
  start_date?: string;
  mandate_id?: string;
  folio_no?: string;
  all_units: boolean;
  comment?: string;
  transaction_date: string;
  status: string;
  created_at: string;
  scheme_name?: string;
  scheme_amc?: string;
  scheme_type?: string;
}


