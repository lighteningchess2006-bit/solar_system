const incomeForm = document.querySelector("[data-income-form]");
const savedValues = JSON.parse(document.getElementById("income-values").textContent);
const metricInput = incomeForm.elements.namedItem("metric");
const amountInput = incomeForm.elements.namedItem("amount");
let selectedMetric = metricInput.value;

metricInput.addEventListener("change", () => {
  savedValues[selectedMetric] = amountInput.value;
  selectedMetric = metricInput.value;
  amountInput.value = savedValues[selectedMetric] ?? "";
});
