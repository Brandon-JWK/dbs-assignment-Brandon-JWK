window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    // Check if the user is logged in before making any requests
    if (!token) {
        console.error("User not authenticated.");
        tableBody.innerHTML = `<tr><td colspan="5" style="color:red;">You must be logged in to view this data.</td></tr>`;
        return;
    }

    // Load initial data for top-selling products
    fetchTopSellingProducts();

    // Handle form submission for filtering
    form.addEventListener("submit", handleFormSubmission);

    // Fetches top-selling product data from the backend with optional query parameters
    function fetchTopSellingProducts(queryParams = "") {
        const url = queryParams
            ? `/dashboard/topSellingProducts?${queryParams}`
            : `/dashboard/topSellingProducts`;

        fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(res => res.json())
            .then(data => renderTable(data))
            .catch(err => {
                console.error("Fetch error:", err);
                tableBody.innerHTML = `<tr><td colspan="5" style="color:red;">Error loading data</td></tr>`;
            });
    }

    // Handles form submission and validates user input before fetching data
    function handleFormSubmission(event) {
        event.preventDefault();

        const formData = new FormData(form);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
            const trimmed = value.trim();

            // Validate that limit is a positive integer if provided
            if (key === "limitCount" && trimmed !== "") {
                const num = parseInt(trimmed);
                if (isNaN(num) || num <= 0) {
                    alert("Limit must be a positive number.");
                    return;
                }
            }

            if (trimmed !== "") {
                params.append(key, trimmed);
            }
        }

        fetchTopSellingProducts(params.toString());
    }

    // Renders the fetched data into the table
    function renderTable(data) {
        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = "<tr><td colspan='5'>No records found.</td></tr>";
            return;
        }

        let html = "";
        for (const row of data) {
            html += `
                <tr>
                    <td>${row.productId}</td>
                    <td>${row.name}</td>
                    <td>${row.productType}</td>
                    <td>${row.totalUnitsSold}</td>
                    <td>${row.totalRevenue}</td>
                </tr>
            `;
        }

        tableBody.innerHTML = html;
    }
});