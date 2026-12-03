const countries = [
  { code: "CM", name: "Cameroon" },
  { code: "GH", name: "Ghana" },
  { code: "KE", name: "Kenya" },
  { code: "MW", name: "Malawi" },
  { code: "TZ", name: "Tanzania" },
  { code: "UG", name: "Uganda" },
  { code: "US", name: "United States" },
  { code: "ZM", name: "Zambia" }
];

export const currencies = [
  ["KES", "Kenyan Shilling"],
  ["ZMW", "Zambian Kwacha"],
  ["UGX", "Ugandan Shilling"],
  ["TZS", "Tanzanian Shilling"],
  ["USD", "US Dollar"],
  ["XAF", "Central African CFA Franc"],
  ["GHS", "Ghanaian Cedi"],
  ["MWK", "Malawian Kwacha"]
].map(([code, name]) => ({ code, name }));

export function fillCountrySelect(select, selected = "KE") {
  if (!select) return;
  select.replaceChildren(new Option("Select your country", ""));
  countries.forEach(({ code, name }) => select.add(new Option(name, code)));
  select.value = selected;
}

export function fillCurrencySelect(select, selected = "KES") {
  if (!select) return;
  select.replaceChildren(
    ...currencies.map(({ code, name }) => new Option(`${name} (${code})`, code))
  );
  select.value = selected;
}
