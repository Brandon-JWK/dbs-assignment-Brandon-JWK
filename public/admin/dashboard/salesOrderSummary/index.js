window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    // Validate token presence
    if (!token) {
        console.error("Authentication token missing.");
        tableBody.innerHTML = `<tr><td colspan="8" style="color:red;">You must be logged in to view this data.</td></tr>`;
        return;
    }

    // Load initial sales order summary data
    fetchSalesOrderSummary();

    // Handle filter form submission
    form.addEventListener("submit", handleFormSubmission);

    // Fetches sales order summary data from the server
    function fetchSalesOrderSummary(queryParams = "") {
        const url = queryParams
            ? `/dashboard/salesOrderSummary?${queryParams}`
            : `/dashboard/salesOrderSummary`;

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

    // Extracts and validates form input before sending it as query params
    function handleFormSubmission(event) {
        event.preventDefault();

        const formData = new FormData(form);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
            const trimmed = value.trim();

            // Optional: validate specific fields (e.g., date format, allowed sortBy)
            if (key === "startDate" || key === "endDate") {
                if (trimmed && isNaN(Date.parse(trimmed))) {
                    alert(`Invalid date format for ${key}.`);
                    return;
                }
            }

            if (key === "sortBy" && trimmed) {
                const allowedSorts = ["totalOrders", "totalSpent", "totalQuantity"];
                if (!allowedSorts.includes(trimmed)) {
                    alert("Invalid sortBy option.");
                    return;
                }
            }

            if (trimmed !== "") {
                params.append(key, trimmed);
            }
        }

        fetchSalesOrderSummary(params.toString());
    }

    // Renders the data rows into the summary table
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