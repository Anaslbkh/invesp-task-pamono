/**
 * Quick View Modal
 * E-commerce modal for quick product preview without leaving the page
 *
 * Architecture:
 * - IIFE for encapsulation and avoiding global scope pollution
 * - Module pattern with centralized state management
 * - Event delegation and efficient DOM caching
 * - AbortController for proper event cleanup
 */

(function () {
  "use strict";

  // ============================================================================
  // CONFIGURATION
  // ============================================================================
  // Centralized config for easy maintenance and testing

  const CONFIG = {
    SELECTORS: {
      PRODUCT_CONTAINER:
        ".category-product-list.product-list.test.layout-module",
      PRODUCT_ARTICLE: "article",
      PRODUCT_LINK: "a",
      PRODUCT_IMAGE: "img",
      LINK_WRAPPER: "a.link-wrapper",
      TITLE: ".contents .title",
      PRICE_BOX: ".price-box",
      SPECIAL_PRICE: ".special-price .price",
      REGULAR_PRICE: ".regular-price .price",
      OLD_PRICE: ".old-price .price",
      SOLD_OUT: ".sold-out",
      IMAGE_GALLERY: ".image-list .images .item",
      THUMB_IMAGE: "img.thumb",
    },

    ZOOM: {
      FACTOR: 2.0,
    },

    CSS_CLASSES: {
      MODAL_OPEN: "modal-open",
      ACTIVE: "active",
      HAS_QUICK_VIEW: "has-quick-view-button",
      HIDDEN: "hidden",
    },
  };

  // ============================================================================
  // STATE MANAGEMENT
  // ============================================================================
  // Single source of truth for application state

  const state = {
    modalElements: null,
    currentSlideIndex: 0,
    mainCarouselSlides: [],
    thumbImageWrappers: [],
    mutationObserver: null,
  };

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  /**
   * Toggles CSS class on element
   * @param {HTMLElement} element - Target element
   * @param {string} className - Class to toggle
   * @param {boolean} force - Force add (true) or remove (false)
   */
  function toggleClass(element, className, force) {
    if (element) {
      element.classList.toggle(className, force);
    }
  }

  // ============================================================================
  // MODAL CREATION
  // ============================================================================

  /**
   * Creates and initializes the modal structure
   * Only creates once, returns cached version on subsequent calls
   */
  function createQuickViewModalElements() {
    // Return cached elements if already created
    if (state.modalElements?.overlay) {
      return state.modalElements;
    }

    // Create modal structure
    const modalOverlay = document.createElement("div");
    modalOverlay.className = "modal-overlay";

    const modalContent = document.createElement("div");
    modalContent.className = "modal-content";

    const closeButton = document.createElement("button");
    closeButton.className = "close-button";
    closeButton.setAttribute("aria-label", "Close modal");
    closeButton.innerHTML = "×";

    const modalInnerContainer = document.createElement("div");
    modalInnerContainer.className = "modal-inner-container";

    // Carousel section
    const carouselContainer = document.createElement("div");
    carouselContainer.className = "quick-view-carousel-container";
    carouselContainer.innerHTML = `
      <div class="carousel-loading">
        <div class="loading-spinner"></div>
        <p>Loading product...</p>
      </div>
      <div class="quick-view-carousel">
        <div class="carousel-track"></div>
        <button class="carousel-nav prev" aria-label="Previous image"><</button>
        <button class="carousel-nav next" aria-label="Next image">></button>
      </div>
      <div class="carousel-thumbnails"></div>
    `;

    // Product details section
    const productDetails = document.createElement("div");
    productDetails.className = "quick-view-product-details";
    productDetails.innerHTML = `
      <h3 class="product-title">
        <a class="product-title-link" href="#" target="_blank" rel="noopener noreferrer"></a>
      </h3>
      <p class="product-type"></p>
      <p class="product-id-sku"></p>
      <p class="product-designer"></p>
      <p class="product-materials"></p>
      <p class="product-color"></p>
      <p class="product-style"></p>
      <p class="product-period"></p>
      <p class="product-country"></p>
      <p class="product-dimensions"></p>
      <p class="product-price"></p>
      <a class="quick-view-more-info" href="#" target="_blank" rel="noopener noreferrer">
        View Full Product Details
      </a>
      <button class="modal_addBtn">View Product</button>
    `;

    // Assemble modal structure
    modalInnerContainer.appendChild(carouselContainer);
    modalInnerContainer.appendChild(productDetails);
    modalContent.appendChild(modalInnerContainer);
    modalContent.appendChild(closeButton);
    modalOverlay.appendChild(modalContent);
    document.body.appendChild(modalOverlay);

    // Cache DOM references for better performance
    state.modalElements = {
      overlay: modalOverlay,
      modalContent: modalContent,
      closeButton: closeButton,
      loadingSpinner: carouselContainer.querySelector(".carousel-loading"),
      carouselTrack: carouselContainer.querySelector(".carousel-track"),
      prevButton: carouselContainer.querySelector(".carousel-nav.prev"),
      nextButton: carouselContainer.querySelector(".carousel-nav.next"),
      carouselThumbnailsContainer: carouselContainer.querySelector(
        ".carousel-thumbnails"
      ),
      productTitleElement: productDetails.querySelector(".product-title-link"),
      productPriceElement: productDetails.querySelector(".product-price"),
      productTypeElement: productDetails.querySelector(".product-type"),
      productIdSkuElement: productDetails.querySelector(".product-id-sku"),
      productDesignerElement: productDetails.querySelector(".product-designer"),
      productMaterialsElement:
        productDetails.querySelector(".product-materials"),
      productColorElement: productDetails.querySelector(".product-color"),
      productStyleElement: productDetails.querySelector(".product-style"),
      productPeriodElement: productDetails.querySelector(".product-period"),
      productCountryElement: productDetails.querySelector(".product-country"),
      productDimensionsElement: productDetails.querySelector(
        ".product-dimensions"
      ),
      productMoreInfoLink: productDetails.querySelector(
        ".quick-view-more-info"
      ),
      productAddBtn: productDetails.querySelector(".modal_addBtn"),
    };

    // Attach event listeners once during initialization
    state.modalElements.closeButton.addEventListener("click", handleCloseModal);
    state.modalElements.overlay.addEventListener("click", handleOverlayClick);
    state.modalElements.prevButton.addEventListener("click", handlePrevSlide);
    state.modalElements.nextButton.addEventListener("click", handleNextSlide);

    return state.modalElements;
  }

  // ============================================================================
  // CAROUSEL MANAGEMENT
  // ============================================================================

  /**
   * Updates carousel position and navigation button states
   */
  function updateCarousel() {
    const { carouselTrack, prevButton, nextButton } = state.modalElements;

    if (state.mainCarouselSlides.length === 0) {
      carouselTrack.style.transform = "translateX(0)";
      prevButton.disabled = true;
      nextButton.disabled = true;
      return;
    }

    // Update carousel position
    const offset = -state.currentSlideIndex * 100;
    carouselTrack.style.transform = `translateX(${offset}%)`;

    // Update navigation button states
    prevButton.disabled = state.currentSlideIndex === 0;
    nextButton.disabled =
      state.currentSlideIndex === state.mainCarouselSlides.length - 1;

    // Highlight active thumbnail
    state.thumbImageWrappers.forEach((thumbWrapper, index) => {
      toggleClass(
        thumbWrapper,
        CONFIG.CSS_CLASSES.ACTIVE,
        index === state.currentSlideIndex
      );
    });
  }

  // ============================================================================
  // MODAL CONTROL
  // ============================================================================

  /**
   * Opens modal and prepares for new product
   */
  function openModal() {
    document.body.classList.add(CONFIG.CSS_CLASSES.MODAL_OPEN);
    state.modalElements.overlay.classList.add(CONFIG.CSS_CLASSES.ACTIVE);
    state.modalElements.loadingSpinner.classList.add(CONFIG.CSS_CLASSES.ACTIVE);
    resetCarouselContent();
    resetProductDetails();
  }

  /**
   * Clears carousel and resets to initial state
   */
  function resetCarouselContent() {
    state.modalElements.carouselTrack.innerHTML = "";
    state.modalElements.carouselThumbnailsContainer.innerHTML = "";
    state.mainCarouselSlides = [];
    state.thumbImageWrappers = [];
    state.currentSlideIndex = 0;
  }

  /**
   * Clears all product detail fields
   */
  function resetProductDetails() {
    state.modalElements.productTitleElement.textContent = "";
    state.modalElements.productTitleElement.href = "#";
    state.modalElements.productPriceElement.innerHTML = "";
    state.modalElements.productTypeElement.textContent = "";
    state.modalElements.productIdSkuElement.textContent = "";
    state.modalElements.productDesignerElement.textContent = "";
    state.modalElements.productMaterialsElement.textContent = "";
    state.modalElements.productColorElement.textContent = "";
    state.modalElements.productStyleElement.textContent = "";
    state.modalElements.productPeriodElement.textContent = "";
    state.modalElements.productCountryElement.textContent = "";
    state.modalElements.productDimensionsElement.textContent = "";
    state.modalElements.productMoreInfoLink.href = "#";
    state.modalElements.productAddBtn.onclick = null;
  }

  /**
   * Closes modal and returns to normal state
   */
  function closeModal() {
    document.body.classList.remove(CONFIG.CSS_CLASSES.MODAL_OPEN);
    state.modalElements.overlay.classList.remove(CONFIG.CSS_CLASSES.ACTIVE);
    resetCarouselContent();
    state.modalElements.loadingSpinner.classList.add(CONFIG.CSS_CLASSES.ACTIVE);
    updateCarousel();
  }

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  function handleCloseModal() {
    closeModal();
  }

  function handleOverlayClick(event) {
    if (event.target === state.modalElements.overlay) {
      closeModal();
    }
  }

  function handlePrevSlide() {
    if (state.currentSlideIndex > 0) {
      state.currentSlideIndex--;
      updateCarousel();
      setupZoomForCurrentSlide();
    }
  }

  function handleNextSlide() {
    if (state.currentSlideIndex < state.mainCarouselSlides.length - 1) {
      state.currentSlideIndex++;
      updateCarousel();
      setupZoomForCurrentSlide();
    }
  }

  function setupZoomForCurrentSlide() {
    const currentImg =
      state.mainCarouselSlides[state.currentSlideIndex]?.querySelector("img");
    if (currentImg && currentImg.dataset.zoomUrl) {
      setupMagicZoom(currentImg, currentImg.dataset.zoomUrl);
    }
  }

  // ============================================================================
  // IMAGE ZOOM
  // ============================================================================

  /**
   * Sets up image zoom with high-res image swapping
   * Supports both mouse (desktop) and touch (mobile) interactions
   * @param {HTMLImageElement} imageElement - Image to enable zoom on
   * @param {string} zoomImageUrl - High-resolution image URL
   */
  function setupMagicZoom(imageElement, zoomImageUrl) {
    const holder = imageElement.parentNode;

    // Validate that zoom image is available
    if (!zoomImageUrl || !imageElement.complete) {
      return;
    }

    // Store original src for restoration
    const originalSrc = imageElement.src;
    let isZoomed = false;
    let touchZoomEnabled = false;

    /**
     * Handles mouse-based zoom for desktop
     */
    const handleZoom = (event) => {
      if (touchZoomEnabled) return;

      const imgRect = imageElement.getBoundingClientRect();
      const mouseX = event.clientX - imgRect.left;
      const mouseY = event.clientY - imgRect.top;

      // Calculate mouse position as percentage
      const xPercent = mouseX / imgRect.width;
      const yPercent = mouseY / imgRect.height;

      const clampedX = Math.max(0, Math.min(1, xPercent));
      const clampedY = Math.max(0, Math.min(1, yPercent));

      // Set zoom origin to mouse position
      const originX = clampedX * 100;
      const originY = clampedY * 100;

      imageElement.style.transformOrigin = `${originX}% ${originY}%`;
      imageElement.style.transform = `scale(${CONFIG.ZOOM.FACTOR})`;
    };

    /**
     * Handles touch-based zoom for mobile/tablet
     */
    const handleTouchZoom = (event) => {
      // Prevent default to avoid scrolling while zooming
      if (isZoomed) {
        event.preventDefault();
      }

      const touch = event.touches[0];
      const imgRect = imageElement.getBoundingClientRect();
      const touchX = touch.clientX - imgRect.left;
      const touchY = touch.clientY - imgRect.top;

      // Calculate touch position as percentage (0 to 1)
      const xPercent = touchX / imgRect.width;
      const yPercent = touchY / imgRect.height;

      // Clamp values between 0 and 1
      const clampedX = Math.max(0, Math.min(1, xPercent));
      const clampedY = Math.max(0, Math.min(1, yPercent));

      // Calculate transform origin (where to zoom from)
      const originX = clampedX * 100;
      const originY = clampedY * 100;

      // Apply zoom transformation
      imageElement.style.transformOrigin = `${originX}% ${originY}%`;
      imageElement.style.transform = `scale(${CONFIG.ZOOM.FACTOR})`;
    };

    /**
     * Toggles zoom on touch devices (tap to zoom in/out)
     */
    const handleTouchToggle = (event) => {
      touchZoomEnabled = true;

      if (!isZoomed) {
        // Zoom in
        isZoomed = true;
        holder.classList.add("zooming");
        imageElement.style.transition = "transform 0.15s ease-out";

        // Swap to high-res image for better quality
        if (zoomImageUrl && zoomImageUrl !== originalSrc) {
          imageElement.src = zoomImageUrl;
        }

        // Zoom to touch point
        handleTouchZoom(event);
      } else {
        // Zoom out
        resetZoom();
      }
    };

    /**
     * Activates zoom on mouse enter (desktop)
     */
    const handleMouseEnter = (event) => {
      // Don't activate if touch zoom is active
      if (touchZoomEnabled) return;

      isZoomed = true;
      // Add zoom cursor and enable smooth transitions
      holder.classList.add("zooming");
      imageElement.style.transition = "transform 0.15s ease-out";

      // Swap to high-res image for better quality
      if (zoomImageUrl && zoomImageUrl !== originalSrc) {
        imageElement.src = zoomImageUrl;
      }

      // Trigger initial zoom at cursor position
      handleZoom(event);
    };

    /**
     * Deactivates zoom on mouse leave (desktop)
     */
    const handleMouseLeave = () => {
      // Don't deactivate if touch zoom is active
      if (touchZoomEnabled) return;

      resetZoom();
    };

    /**
     * Resets zoom to original state
     */
    const resetZoom = () => {
      isZoomed = false;
      touchZoomEnabled = false;
      // Reset zoom and remove cursor
      holder.classList.remove("zooming");
      imageElement.style.transform = "scale(1)";
      imageElement.style.transformOrigin = "center center";
      imageElement.style.transition = "transform 0.2s ease-out";

      // Restore original image
      if (imageElement.src !== originalSrc) {
        imageElement.src = originalSrc;
      }
    };

    // Clean up previous event listeners using AbortController
    if (imageElement._zoomController) {
      imageElement._zoomController.abort();
    }

    const controller = new AbortController();
    const { signal } = controller;

    // Desktop events
    imageElement.addEventListener("mouseenter", handleMouseEnter, { signal });
    imageElement.addEventListener("mousemove", handleZoom, { signal });
    imageElement.addEventListener("mouseleave", handleMouseLeave, { signal });

    // Mobile/Tablet events
    imageElement.addEventListener("touchstart", handleTouchToggle, {
      signal,
      passive: false,
    });
    imageElement.addEventListener("touchmove", handleTouchZoom, {
      signal,
      passive: false,
    });

    imageElement._zoomController = controller;
  }

  // ============================================================================
  // DATA FETCHING
  // ============================================================================

  /**
   * Fetches and parses product page HTML
   * @param {string} productUrl - Product page URL
   * @returns {Promise<Object|null>} Extracted product data or null on error
   */
  async function fetchProductDetails(productUrl) {
    try {
      const response = await fetch(productUrl);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");

      // Extract product details
      const details = {
        dimensions: extractDimensions(doc),
        imageUrls: [],
        thumbnailUrls: [],
        zoomLensImageUrls: [],
        // Add additional product information
        ...extractAdditionalDetails(doc),
      };

      // Extract images
      extractProductImages(doc, details);

      return details;
    } catch (error) {
      console.error("Error fetching product data:", error);
      return null;
    }
  }

  /**
   * Extracts product dimensions from HTML
   * @param {Document} doc - Parsed HTML document
   * @returns {string} Formatted dimensions string
   */
  function extractDimensions(doc) {
    const dimensions = [];

    // Try specific dimension values first
    const dimensionsContainer = doc.querySelector(
      ".product-attributes-container .item-row.dimensions"
    );

    if (dimensionsContainer) {
      const width = dimensionsContainer
        .querySelector(".width .value")
        ?.textContent.trim();
      const height = dimensionsContainer
        .querySelector(".height .value")
        ?.textContent.trim();
      const depth = dimensionsContainer
        .querySelector(".depth .depth .value")
        ?.textContent.trim();

      if (width) dimensions.push(`W: ${width}`);
      if (height) dimensions.push(`H: ${height}`);
      if (depth) dimensions.push(`D: ${depth}`);
    }

    // Fallback to general list
    if (dimensions.length === 0) {
      const dimItems = doc.querySelectorAll(
        ".product-details-container .product-attributes .list.dimensions .item"
      );

      dimItems.forEach((item) => {
        const label = item.querySelector(".label")?.textContent.trim();
        const value = item.querySelector(".value")?.textContent.trim();
        if (label && value) {
          dimensions.push(`${label}: ${value}`);
        }
      });
    }

    return dimensions.length > 0 ? dimensions.join(", ") : "";
  }

  /**
   * Extracts additional product details (SKU, designer, materials, etc.)
   * @param {Document} doc - Parsed HTML document
   * @returns {Object} Additional product details
   */
  function extractAdditionalDetails(doc) {
    const details = {};

    // Extract from properties table
    const propertyRows = doc.querySelectorAll(".properties tr");

    propertyRows.forEach((row) => {
      const header = row.querySelector("th")?.textContent.trim();
      const value = row.querySelector("td")?.textContent.trim();

      if (!header || !value) return;

      // Map table headers to detail properties
      if (header === "Product Code") {
        details.sku = value;
      } else if (header === "Creator") {
        // Extract designer name from link or text
        const designerLink = row.querySelector("td a");
        details.designer = designerLink
          ? designerLink.textContent.trim()
          : value;
      } else if (header === "Materials") {
        details.materials = value;
      } else if (header === "Color") {
        details.color = value;
      } else if (header === "Style") {
        details.style = value;
      } else if (header === "Design Period") {
        details.period = value;
      } else if (header === "Country of Manufacture") {
        details.country = value;
      }
    });

    // Fallback: try to get SKU from data attribute
    if (!details.sku) {
      const productArticle = doc.querySelector(
        "article.product-details[data-product-sku]"
      );
      details.sku = productArticle?.getAttribute("data-product-sku") || "";
    }

    // Extract product type if available
    const productType = doc.querySelector(".product-type");
    if (productType) {
      details.productType = productType.textContent.trim();
    }

    return details;
  }

  /**
   * Extracts product images and generates zoom URLs
   * @param {Document} doc - Parsed HTML document
   * @param {Object} details - Details object to populate
   */
  function extractProductImages(doc, details) {
    doc.querySelectorAll(CONFIG.SELECTORS.IMAGE_GALLERY).forEach((li) => {
      const mainImageUrl =
        li.getAttribute("data-gallery") || li.querySelector("a")?.href;
      const thumbImageUrl = li.querySelector(CONFIG.SELECTORS.THUMB_IMAGE)?.src;

      if (!mainImageUrl || details.imageUrls.includes(mainImageUrl)) {
        return;
      }

      // Generate high-res zoom URL by replacing path segment
      const zoomLensImageUrl = mainImageUrl.includes("/p/")
        ? mainImageUrl.replace(/\/p\/[a-z]\//, "/p/z/")
        : mainImageUrl;

      details.imageUrls.push(mainImageUrl);
      details.thumbnailUrls.push(thumbImageUrl || mainImageUrl);
      details.zoomLensImageUrls.push(zoomLensImageUrl);
    });

    if (details.imageUrls.length === 0) {
      extractFallbackImages(doc, details);
    }
  }

  /**
   * Fallback: extract images from meta tags if gallery is empty
   * @param {Document} doc - Parsed HTML document
   * @param {Object} details - Details object to populate
   */
  function extractFallbackImages(doc, details) {
    const metaImage = doc.querySelector('meta[property="og:image"]');
    const itempropImage = doc.querySelector(
      '.product-details meta[itemprop="image"]'
    );

    const url =
      metaImage?.getAttribute("content") ||
      itempropImage?.getAttribute("content");

    if (url) {
      const zoomUrl = url.includes("/p/")
        ? url.replace(/\/p\/[a-z]\//, "/p/z/")
        : url;
      details.imageUrls.push(url);
      details.thumbnailUrls.push(url);
      details.zoomLensImageUrls.push(zoomUrl);
    }
  }

  // ============================================================================
  // MODAL POPULATION
  // ============================================================================

  /**
   * Loads product data and populates modal
   * @param {string} productUrl - Product page URL
   * @param {string} productTitleInitial - Initial title from card
   * @param {string} productPriceHtmlInitial - Initial price HTML from card
   */
  async function populateModal(
    productUrl,
    productTitleInitial,
    productPriceHtmlInitial
  ) {
    // Show initial data immediately
    setInitialProductInfo(
      productUrl,
      productTitleInitial,
      productPriceHtmlInitial
    );

    const productDetails = await fetchProductDetails(productUrl);

    if (!productDetails) {
      showLoadingError();
      return;
    }

    updateProductInfo(productDetails, productUrl);

    if (productDetails.imageUrls.length > 0) {
      await setupCarousel(productDetails);
    } else {
      showNoImagesMessage();
    }
  }

  /**
   * Displays initial product info from card (before fetch completes)
   */
  function setInitialProductInfo(productUrl, title, priceHtml) {
    const {
      productTitleElement,
      productPriceElement,
      productMoreInfoLink,
      productAddBtn,
    } = state.modalElements;

    productTitleElement.textContent = title;
    productTitleElement.href = productUrl;
    productPriceElement.innerHTML = priceHtml;
    productMoreInfoLink.href = productUrl;
    productAddBtn.onclick = () => (window.location.href = productUrl);
  }

  /**
   * Updates modal with fetched product details
   * Only displays fields that have data
   */
  function updateProductInfo(details, productUrl) {
    const {
      productTypeElement,
      productIdSkuElement,
      productDesignerElement,
      productMaterialsElement,
      productColorElement,
      productStyleElement,
      productPeriodElement,
      productCountryElement,
      productDimensionsElement,
      productMoreInfoLink,
    } = state.modalElements;

    // Update each field only if data exists
    productTypeElement.textContent = details.productType || "";

    productIdSkuElement.textContent = details.sku
      ? `Product Code: ${details.sku}`
      : "";

    productDesignerElement.textContent = details.designer
      ? `Designer: ${details.designer}`
      : "";

    productMaterialsElement.textContent = details.materials
      ? `Materials: ${details.materials}`
      : "";

    productColorElement.textContent = details.color
      ? `Color: ${details.color}`
      : "";

    productStyleElement.textContent = details.style
      ? `Style: ${details.style}`
      : "";

    productPeriodElement.textContent = details.period
      ? `Period: ${details.period}`
      : "";

    productCountryElement.textContent = details.country
      ? `Made in: ${details.country}`
      : "";

    productDimensionsElement.textContent = details.dimensions
      ? `Dimensions: ${details.dimensions}`
      : "";

    productMoreInfoLink.href = productUrl;
  }

  /**
   * Shows loading error message
   */
  function showLoadingError() {
    const {
      loadingSpinner,
      prevButton,
      nextButton,
      carouselThumbnailsContainer,
    } = state.modalElements;
    loadingSpinner.innerHTML =
      "<p>Failed to load product details. Please try again.</p>";
    toggleClass(prevButton, CONFIG.CSS_CLASSES.HIDDEN, true);
    toggleClass(nextButton, CONFIG.CSS_CLASSES.HIDDEN, true);
    toggleClass(carouselThumbnailsContainer, CONFIG.CSS_CLASSES.HIDDEN, true);
  }

  /**
   * Shows message when no images are available
   */
  function showNoImagesMessage() {
    const {
      carouselTrack,
      prevButton,
      nextButton,
      carouselThumbnailsContainer,
      loadingSpinner,
    } = state.modalElements;
    carouselTrack.innerHTML = `
      <div class="carousel-slide no-images">
        <p>No images available for this product.</p>
        <p class="small">Please visit the full product page.</p>
      </div>
    `;
    toggleClass(prevButton, CONFIG.CSS_CLASSES.HIDDEN, true);
    toggleClass(nextButton, CONFIG.CSS_CLASSES.HIDDEN, true);
    toggleClass(carouselThumbnailsContainer, CONFIG.CSS_CLASSES.HIDDEN, true);
    loadingSpinner.classList.remove(CONFIG.CSS_CLASSES.ACTIVE);
  }

  /**
   * Creates carousel slides and thumbnails for product images
   * Loads all images in parallel for better performance
   * @param {Object} productDetails - Product details with image URLs
   */
  async function setupCarousel(productDetails) {
    const {
      carouselTrack,
      carouselThumbnailsContainer,
      loadingSpinner,
      prevButton,
      nextButton,
    } = state.modalElements;

    // Clear existing content
    resetCarouselContent();

    const imagesLoadedPromises = [];

    productDetails.imageUrls.forEach((mainUrl, index) => {
      const zoomUrl = productDetails.zoomLensImageUrls[index] || mainUrl;

      // Create main carousel slide
      const slide = createCarouselSlide(mainUrl, zoomUrl, productDetails.title);
      carouselTrack.appendChild(slide);
      state.mainCarouselSlides.push(slide);

      // Create thumbnail
      const thumbWrapper = createThumbnail(
        mainUrl,
        index,
        productDetails.title
      );
      carouselThumbnailsContainer.appendChild(thumbWrapper);
      state.thumbImageWrappers.push(thumbWrapper);

      // Track image loading
      const img = slide.querySelector("img");
      imagesLoadedPromises.push(createImageLoadPromise(img, zoomUrl));
    });

    // Wait for all images to load, then hide spinner
    Promise.all(imagesLoadedPromises).finally(() => {
      loadingSpinner.classList.remove(CONFIG.CSS_CLASSES.ACTIVE);
    });

    // Initialize carousel
    state.currentSlideIndex = 0;
    updateCarousel();

    // Update navigation visibility
    const showNav = productDetails.imageUrls.length > 1;
    toggleClass(prevButton, CONFIG.CSS_CLASSES.HIDDEN, !showNav);
    toggleClass(nextButton, CONFIG.CSS_CLASSES.HIDDEN, !showNav);
    toggleClass(
      carouselThumbnailsContainer,
      CONFIG.CSS_CLASSES.HIDDEN,
      !showNav
    );
  }

  /**
   * Creates a carousel slide element
   */
  function createCarouselSlide(imageUrl, zoomUrl, altText) {
    const slide = document.createElement("div");
    slide.className = "carousel-slide";

    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = altText || "Product image";
    img.dataset.zoomUrl = zoomUrl;

    slide.appendChild(img);
    return slide;
  }

  /**
   * Creates a thumbnail with click handler
   */
  function createThumbnail(imageUrl, index, altText) {
    const thumbWrapper = document.createElement("div");
    thumbWrapper.className = "thumb-image-wrapper";

    const thumbImg = document.createElement("img");
    thumbImg.src = imageUrl;
    thumbImg.alt = `Thumbnail ${index + 1}${altText ? " for " + altText : ""}`;
    thumbImg.className = "thumb-image";

    thumbWrapper.appendChild(thumbImg);

    thumbWrapper.addEventListener("click", () => {
      state.currentSlideIndex = index;
      updateCarousel();
      setupZoomForCurrentSlide();
    });

    return thumbWrapper;
  }

  /**
   * Wraps image loading in a promise
   */
  function createImageLoadPromise(img, zoomUrl) {
    return new Promise((resolve) => {
      if (img.complete) {
        setupMagicZoom(img, zoomUrl);
        resolve();
      } else {
        img.onload = () => {
          setupMagicZoom(img, zoomUrl);
          resolve();
        };
        img.onerror = resolve;
      }
    });
  }

  // ============================================================================
  // PRODUCT CARD INITIALIZATION
  // ============================================================================

  /**
   * Watches for dynamically added products and adds Quick View buttons
   * Handles SPAs and infinite scroll
   */
  function initializeProductObserver() {
    const container = document.querySelector(
      CONFIG.SELECTORS.PRODUCT_CONTAINER
    );

    if (!container) {
      console.warn(
        "Product container not found. Quick View may not work on this page."
      );
      return;
    }

    state.mutationObserver = new MutationObserver((mutationsList) => {
      for (const mutation of mutationsList) {
        if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeName === "ARTICLE") {
              addQuickViewButtonToArticle(node);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
              node
                .querySelectorAll(CONFIG.SELECTORS.PRODUCT_ARTICLE)
                .forEach(addQuickViewButtonToArticle);
            }
          });
        }
      }
    });

    state.mutationObserver.observe(container, {
      childList: true,
      subtree: true,
    });

    // Process existing articles
    container
      .querySelectorAll(CONFIG.SELECTORS.PRODUCT_ARTICLE)
      .forEach(addQuickViewButtonToArticle);
  }

  /**
   * Adds Quick View button to a product card
   * Safe to call multiple times (won't add duplicates)
   * @param {HTMLElement} article - Product card element
   */
  function addQuickViewButtonToArticle(article) {
    if (article.classList.contains(CONFIG.CSS_CLASSES.HAS_QUICK_VIEW)) {
      return;
    }

    const image = article.querySelector(CONFIG.SELECTORS.PRODUCT_IMAGE);
    if (!image) {
      return;
    }

    const quickViewButton = document.createElement("button");
    quickViewButton.textContent = "Quick View";
    quickViewButton.className = "quick-view-button";
    quickViewButton.setAttribute("aria-label", "Quick view product");

    const linkWrapper = article.querySelector(CONFIG.SELECTORS.LINK_WRAPPER);
    const container = linkWrapper || article;
    container.appendChild(quickViewButton);

    quickViewButton.addEventListener("click", (event) => {
      handleQuickViewClick(event, article);
    });

    article.classList.add(CONFIG.CSS_CLASSES.HAS_QUICK_VIEW);
  }

  /**
   * Handles Quick View button click
   * @param {Event} event - Click event
   * @param {HTMLElement} article - Product card element
   */
  function handleQuickViewClick(event, article) {
    event.preventDefault();
    event.stopPropagation();

    // Extract product data from card
    const productData = extractProductDataFromCard(article);

    if (!productData.url) {
      console.error("Product URL not found for quick view.");
      return;
    }

    // Open modal and populate with data
    openModal();
    populateModal(productData.url, productData.title, productData.priceHtml);
  }

  /**
   * Extracts product data from card element
   * @param {HTMLElement} article - Product card element
   * @returns {Object} Product data (url, title, priceHtml)
   */
  function extractProductDataFromCard(article) {
    const productLink = article.querySelector(CONFIG.SELECTORS.PRODUCT_LINK);
    const productTitle =
      article.querySelector(CONFIG.SELECTORS.TITLE)?.textContent.trim() ||
      "Product";
    const productPriceBox = article.querySelector(CONFIG.SELECTORS.PRICE_BOX);

    return {
      url: productLink?.href,
      title: productTitle,
      priceHtml: extractPriceHtml(productPriceBox),
    };
  }

  /**
   * Extracts formatted price HTML from price element
   * @param {HTMLElement} priceBox - Price box element
   * @returns {string} HTML string with price
   */
  function extractPriceHtml(priceBox) {
    if (!priceBox) {
      return "";
    }

    const soldOutElem = priceBox.querySelector(CONFIG.SELECTORS.SOLD_OUT);
    if (soldOutElem) {
      return `<span class="sold-out">${soldOutElem.textContent.trim()}</span>`;
    }

    const specialPriceElem = priceBox.querySelector(
      CONFIG.SELECTORS.SPECIAL_PRICE
    );
    const oldPriceElem = priceBox.querySelector(CONFIG.SELECTORS.OLD_PRICE);
    const regularPriceElem = priceBox.querySelector(
      CONFIG.SELECTORS.REGULAR_PRICE
    );

    if (specialPriceElem && oldPriceElem) {
      return `<span class="special-price">${specialPriceElem.textContent.trim()}</span> <span class="old-price">${oldPriceElem.textContent.trim()}</span>`;
    }

    if (regularPriceElem) {
      return `<span class="price">${regularPriceElem.textContent.trim()}</span>`;
    }

    return "";
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  /**
   * Initializes the Quick View modal
   */
  function initialize() {
    createQuickViewModalElements();
    initializeProductObserver();
  }

  // Start when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
