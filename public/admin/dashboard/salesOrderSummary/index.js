
// you can modify the code to suit your needs
window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    fetchSalesOrderSummary();

    form.addEventListener("submit", handleFormSubmission);

    function fetchSalesOrderSummary(queryParams = "") {
        const url = queryParams ? `/dashboard/salesOrderSummary?${queryParams}` : `/dashboard/salesOrderSummary`;

        fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error("Failed to fetch sales order summary.");
                }
                return response.json();
            })
            .then(data => {
                renderTable(data);
            })
            .catch(error => {
                console.error(error);
                tableBody.innerHTML = `<tr><td colspan="8" style="color:red;">Error loading data</td></tr>`;
            });
    }

    function handleFormSubmission(event) {
        event.preventDefault();

        const formData = new FormData(form);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
            const trimmed = value.trim();
            if (trimmed !== "") {
                params.append(key, trimmed);
            }
        }

        fetchSalesOrderSummary(params.toString());
    }

    function renderTable(data) {
        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = "<tr><td colspan='8'>No records found.</td></tr>";
            return;
        }

        let html = "";

        for (const row of data) {
            html += `
                <tr>
                    <td>${row.memberId}</td>
                    <td>${row.username}</td>
                    <td>${row.gender}</td>
                    <td>${row.ageGroup}</td>
                    <td>${row.productType}</td>
                    <td>${row.totalOrders}</td>
                    <td>${row.totalQuantity}</td>
                    <td>${row.totalSpent}</td>
                </tr>
            `;
        }

        tableBody.innerHTML = html;
    }
});