const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.(jpe?g|png|webp)$/;

function applyPhotos() {
  const map = window.CN_PHOTOS || {};
  document.querySelectorAll("[data-photo-slot]").forEach((slot) => {
    const id = slot.getAttribute("data-photo-slot");
    const entry = map[id];
    let file = "";
    let alt = slot.getAttribute("data-photo-alt") || "";
    if (typeof entry === "string") {
      file = entry.trim();
    } else if (entry && typeof entry === "object") {
      file = String(entry.file || "").trim();
      if (entry.alt) alt = String(entry.alt);
    }
    if (!file || !FILE_NAME.test(file)) return;
    const img = slot.querySelector("img");
    if (!img) return;
    img.alt = alt || "Comida Naturix";
    img.addEventListener(
      "error",
      () => {
        img.removeAttribute("src");
        img.hidden = true;
        slot.classList.remove("has-photo");
      },
      { once: true },
    );
    img.src = `images/photos/${file}`;
    img.hidden = false;
    slot.classList.add("has-photo");
  });
}

const INTENTS = {
  spec: "Requesting the specification sheet",
  quote: "Requesting a bulk quote",
  sample: "Requesting a sample",
};

function setupEnquiry() {
  const form = document.querySelector("#enquiry-form");
  if (!form) return;

  const status = document.querySelector("#form-status");
  const banner = document.querySelector("#enquiry-banner");
  const about = form.querySelector('input[name="enquiry_about"]');
  const button = form.querySelector('button[type="submit"]');
  const params = new URLSearchParams(window.location.search);
  const productId = params.get("product") || "";
  const intent = params.get("intent") || "";

  if (/^[a-z0-9-]+$/.test(productId)) {
    const box = form.querySelector(`input[name="products[]"][value="${productId}"]`);
    if (box) box.checked = true;
  }

  const checked = form.querySelector('input[name="products[]"]:checked');
  let productName = "";
  if (checked) {
    const label = form.querySelector(`label[for="${checked.id}"]`);
    productName = label ? label.textContent.trim() : "";
  }
  let sentence = "";
  if (INTENTS[intent] && productName) sentence = `${INTENTS[intent]} for ${productName}.`;
  else if (INTENTS[intent]) sentence = `${INTENTS[intent]}.`;
  else if (productName) sentence = `About ${productName}.`;
  if (about && sentence) about.value = sentence;
  if (banner && sentence) {
    banner.hidden = false;
    banner.textContent = sentence;
  }

  const showStatus = (message, kind) => {
    if (!status) return;
    status.hidden = false;
    status.dataset.kind = kind;
    status.textContent = message;
    status.focus();
  };

  const clearErrors = () => {
    form.querySelectorAll("[aria-invalid='true']").forEach((el) => {
      el.removeAttribute("aria-invalid");
    });
    form.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    if (status) status.hidden = true;

    const data = new FormData(form);
    const missing = [];
    const company = String(data.get("company") || "").trim();
    const contact = String(data.get("contact_name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const country = String(data.get("country") || "").trim();
    const products = data.getAll("products[]").filter(Boolean);

    if (!company) missing.push(["company", "Enter the company name."]);
    if (!contact) missing.push(["contact_name", "Enter the contact name."]);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      missing.push(["email", "Enter a valid email address."]);
    }
    if (!country) missing.push(["country", "Enter the country or market."]);
    if (products.length === 0) missing.push(["products", "Choose at least one product."]);

    if (missing.length) {
      missing.forEach(([name, text]) => {
        const field = form.querySelector(`[name="${name}"], [name="${name}[]"]`);
        const error = form.querySelector(`[data-error-for="${name}"]`);
        if (field) field.setAttribute("aria-invalid", "true");
        if (error) error.textContent = text;
      });
      showStatus("Please correct the highlighted fields and send the enquiry again.", "error");
      return;
    }

    data.set("response_format", "json");
    const original = button ? button.textContent : "";
    if (button) {
      button.disabled = true;
      button.textContent = "Sending…";
    }

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data,
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!payload || typeof payload.message !== "string") {
        showStatus(
          "We could not read a reply from the enquiry service. Please call +27 83 303 2614 or email louis@comidanaturix.com.",
          "error",
        );
        return;
      }
      if (payload.fields) {
        Object.entries(payload.fields).forEach(([name, text]) => {
          const field = form.querySelector(`[name="${name}"], [name="${name}[]"]`);
          const error = form.querySelector(`[data-error-for="${name}"]`);
          if (field) field.setAttribute("aria-invalid", "true");
          if (error) error.textContent = String(text);
        });
      }
      showStatus(payload.message, payload.ok ? "ok" : "error");
      if (payload.ok) form.reset();
    } catch {
      showStatus(
        "We could not send this enquiry by email from the website yet. Please call +27 83 303 2614 or email louis@comidanaturix.com.",
        "error",
      );
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = original;
      }
    }
  });
}

applyPhotos();
setupEnquiry();
