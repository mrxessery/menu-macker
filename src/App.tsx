import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  CircleHelp,
  Crop,
  FileImage,
  ImagePlus,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Menu as MenuIcon,
  Pencil,
  Phone,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  Utensils,
  X,
} from "lucide-react";
import Cropper, { type Area } from "react-easy-crop";

type MenuColumn = "left" | "center" | "right";

type Category = {
  id: string;
  name: string;
  column: MenuColumn;
};

type Product = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  image?: string;
};

type MenuPage = {
  id: string;
  name: string;
  categories: Category[];
  products: Product[];
};

type MenuData = {
  restaurantName: string;
  menuTitle: string;
  tagline: string;
  phone: string;
  secondaryPhone: string;
  address: string;
  logo?: string;
  primaryColor: string;
  accentColor: string;
  pages: MenuPage[];
  activePageId: string;
};

type StoredMenuData = Omit<MenuData, "pages" | "activePageId"> & {
  pages?: MenuPage[];
  activePageId?: string;
  categories?: Category[];
  products?: Product[];
};

type ProductForm = Omit<Product, "id">;
type CropTarget = "logo" | "product";

const STORAGE_DB = "menu-builder";
const STORAGE_VERSION = 1;
const MENU_STORE = "menus";
const MENU_KEY = "current";

const initialPage: MenuPage = {
  id: "page-1",
  name: "الصفحة 1",
  categories: [
    { id: "cat-sides", name: "المقبلات والإضافات", column: "left" },
    { id: "cat-drinks", name: "المشروبات", column: "left" },
    { id: "cat-family", name: "وجبات العائلة", column: "center" },
    { id: "cat-sharing", name: "وجبات المشاركة", column: "center" },
    { id: "cat-combos", name: "الوجبات الفردية", column: "right" },
  ],
  products: [
    { id: "item-1", categoryId: "cat-sides", name: "بطاطس مقلية", description: "مقرمشة مع رشة ملح خفيفة", price: "60" },
    { id: "item-2", categoryId: "cat-sides", name: "حلقات بصل", description: "٦ قطع · تقدم مع الصوص", price: "45" },
    { id: "item-3", categoryId: "cat-sides", name: "قطع دجاج", description: "دجاج طري ومقرمش", price: "85" },
    { id: "item-4", categoryId: "cat-drinks", name: "كولا", description: "باردة · ٣٣٠ مل", price: "30" },
    { id: "item-5", categoryId: "cat-drinks", name: "مياه معدنية", description: "زجاجة · ٥٠٠ مل", price: "20" },
    { id: "item-6", categoryId: "cat-family", name: "وجبة العائلة", description: "١٢ قطعة · طبقين جانبيين · ٤ قطع خبز", price: "380" },
    { id: "item-7", categoryId: "cat-family", name: "وجبة العائلة الكبيرة", description: "١٦ قطعة · ٣ أطباق جانبية · ٦ قطع خبز", price: "500" },
    { id: "item-8", categoryId: "cat-sharing", name: "صندوق المشاركة", description: "تندرز دجاج · بطاطس · ٤ صوصات", price: "260" },
    { id: "item-9", categoryId: "cat-sharing", name: "لمة الأصدقاء", description: "تشكيلة متنوعة · تكفي ٤ أشخاص", price: "420" },
    { id: "item-10", categoryId: "cat-combos", name: "وجبة الدجاج الكلاسيكية", description: "قطعتان · بطاطس · كول سلو · خبز", price: "110" },
    { id: "item-11", categoryId: "cat-combos", name: "وجبة كرنش دبل", description: "٣ قطع · بطاطس · كول سلو · خبز", price: "145" },
    { id: "item-12", categoryId: "cat-combos", name: "الوجبة الكبيرة", description: "٤ قطع · بطاطس كبيرة · إضافتان · مشروب", price: "220" },
  ],
};

const initialMenu: MenuData = {
  restaurantName: "مطعمك",
  menuTitle: "وجبات دجاج ومقبلات",
  tagline: "طازج · محضّر بعناية",
  phone: "",
  secondaryPhone: "",
  address: "",
  primaryColor: "#171719",
  accentColor: "#c91e32",
  pages: [initialPage],
  activePageId: initialPage.id,
};

const emptyProduct = (categoryId: string): ProductForm => ({
  categoryId,
  name: "",
  description: "",
  price: "",
  image: "",
});

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(STORAGE_DB, STORAGE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(MENU_STORE)) {
        request.result.createObjectStore(MENU_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local menu storage."));
  });
}

async function loadMenu(): Promise<StoredMenuData | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(MENU_STORE, "readonly").objectStore(MENU_STORE).get(MENU_KEY);
    request.onsuccess = () => resolve((request.result as StoredMenuData | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error("Could not load the saved menu."));
    request.transaction?.addEventListener("complete", () => database.close());
  });
}

async function saveMenu(menu: MenuData): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MENU_STORE, "readwrite");
    transaction.objectStore(MENU_STORE).put(menu, MENU_KEY);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save your menu."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Saving your menu was interrupted."));
    };
  });
}

function makeId(): string {
  return crypto.randomUUID();
}

function formatPrice(price: string): string {
  return price.trim() ? `${price.trim().replace(/[0-9]/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)])} ج` : "—";
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace("٫", ".");
}

const legacyCategoryNames: Record<string, string> = {
  "Sides & snacks": "المقبلات والإضافات",
  Drinks: "المشروبات",
  "Family meals": "وجبات العائلة",
  "Sharing boxes": "وجبات المشاركة",
  "Combo meals": "الوجبات الفردية",
  Desserts: "الحلويات",
};

const legacyProductNames: Record<string, string> = {
  "Golden fries": "بطاطس مقلية",
  "Onion rings": "حلقات بصل",
  "Chicken bites": "قطع دجاج",
  Cola: "كولا",
  "Still water": "مياه معدنية",
  "Family feast": "وجبة العائلة",
  "Family feast plus": "وجبة العائلة الكبيرة",
  "The share box": "صندوق المشاركة",
  "Friends & family": "لمة الأصدقاء",
  "Classic chicken box": "وجبة الدجاج الكلاسيكية",
  "Double crunch combo": "وجبة كرنش دبل",
  "The big one": "الوجبة الكبيرة",
  "Pistachio cream cake": "كيكة كريمة الفستق",
};

const legacyDescriptions: Record<string, string> = {
  "Crispy and lightly salted": "مقرمشة مع رشة ملح خفيفة",
  "6 pieces · house dip": "٦ قطع · تقدم مع الصوص",
  "Tender, golden chicken": "دجاج طري ومقرمش",
  "Chilled · 330 ml": "باردة · ٣٣٠ مل",
  "Bottled · 500 ml": "زجاجة · ٥٠٠ مل",
  "12 pieces · 2 large sides · 4 rolls": "١٢ قطعة · طبقين جانبيين · ٤ قطع خبز",
  "16 pieces · 3 large sides · 6 rolls": "١٦ قطعة · ٣ أطباق جانبية · ٦ قطع خبز",
  "Chicken tenders · fries · 4 dips": "تندرز دجاج · بطاطس · ٤ صوصات",
  "A little bit of everything · serves 4": "تشكيلة متنوعة · تكفي ٤ أشخاص",
  "2 pieces · fries · coleslaw · roll": "قطعتان · بطاطس · كول سلو · خبز",
  "3 pieces · fries · coleslaw · roll": "٣ قطع · بطاطس · كول سلو · خبز",
  "4 pieces · large fries · 2 sides · drink": "٤ قطع · بطاطس كبيرة · إضافتان · مشروب",
  "Warm cake with pistachio cream": "كيكة دافئة بكريمة الفستق",
};

function localizeSavedMenu(menu: StoredMenuData): MenuData {
  const { categories: legacyCategories, products: legacyProducts, pages: savedPages, activePageId, ...menuFields } = menu;
  const pages = (savedPages?.length
    ? savedPages
    : [{ id: "page-1", name: "الصفحة 1", categories: legacyCategories ?? [], products: legacyProducts ?? [] }]
  ).map((page, index) => ({
    ...page,
    name: page.name || `الصفحة ${index + 1}`,
    categories: (page.categories ?? []).map((category) => ({
      ...category,
      name: legacyCategoryNames[category.name] ?? category.name,
    })),
    products: (page.products ?? []).map((product) => ({
      ...product,
      name: legacyProductNames[product.name] ?? product.name,
      description: legacyDescriptions[product.description] ?? product.description,
    })),
  }));
  return {
    ...menuFields,
    restaurantName: menu.restaurantName === "YOUR RESTAURANT" ? "مطعمك" : menu.restaurantName,
    menuTitle: menu.menuTitle === "CHICKEN MEALS & SIDES" ? "وجبات دجاج ومقبلات" : menu.menuTitle,
    tagline: menu.tagline === "FRESH · MADE WITH CARE" ? "طازج · محضّر بعناية" : menu.tagline,
    secondaryPhone: menu.secondaryPhone ?? "",
    address: menu.address.trim().startsWith("القنطره شرق")
      ? "المنطقه شرق - المدينه الجديده - شارع الجامعه"
      : menu.address,
    primaryColor: menu.primaryColor === "#e51e2a" ? "#171719" : menu.primaryColor,
    accentColor: menu.accentColor === "#f8ca26" ? "#c91e32" : menu.accentColor,
    pages,
    activePageId: pages.find((page) => page.id === activePageId)?.id ?? pages[0].id,
  };
}

function createCroppedImage(source: string, area: Area, transparent: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const ratio = Math.min(1, 1200 / Math.max(area.width, area.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(area.width * ratio));
      canvas.height = Math.max(1, Math.round(area.height * ratio));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("تعذّر تجهيز الصورة في هذا المتصفح."));
        return;
      }
      if (!transparent) {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(transparent ? "image/png" : "image/jpeg", 0.9));
    };
    image.onerror = () => reject(new Error("تعذّر فتح الصورة المحددة."));
    image.src = source;
  });
}

function App() {
  const [menu, setMenu] = useState<MenuData>(initialMenu);
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [storageMessage, setStorageMessage] = useState("");
  const [modal, setModal] = useState<"category" | "product" | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryForm, setCategoryForm] = useState({ name: "", column: "left" as MenuColumn });
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct(""));
  const [productError, setProductError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [cropTarget, setCropTarget] = useState<CropTarget | null>(null);
  const [cropSource, setCropSource] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const cropArea = useRef<Area | null>(null);
  const productImageInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadMenu()
      .then((savedMenu) => {
        if (active && savedMenu) setMenu(localizeSavedMenu(savedMenu));
      })
      .catch(() => {
        if (active) setStorageMessage("التخزين المحلي غير متاح؛ قد لا تُحفظ التغييرات.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setSaveState("saving");
    const timer = window.setTimeout(() => {
      saveMenu(menu)
        .then(() => {
          setSaveState("saved");
          setStorageMessage("");
        })
        .catch(() => {
          setSaveState("error");
          setStorageMessage("تعذّر حفظ التغييرات. تحقّق من مساحة التخزين ثم حاول مجددًا.");
        });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [menu, loaded]);

  useEffect(() => {
    function fitMenuToPrint() {
      const element = document.getElementById("menu-canvas");
      if (!element) return;
      const pageWidth = (283 * 96) / 25.4;
      const pageHeight = (196 * 96) / 25.4;
      const scale = Math.min(1, pageWidth / element.scrollWidth, pageHeight / element.scrollHeight);
      element.style.zoom = String(scale);
    }

    function resetPrintScale() {
      const element = document.getElementById("menu-canvas");
      if (element) element.style.zoom = "";
    }

    window.addEventListener("beforeprint", fitMenuToPrint);
    window.addEventListener("afterprint", resetPrintScale);
    return () => {
      window.removeEventListener("beforeprint", fitMenuToPrint);
      window.removeEventListener("afterprint", resetPrintScale);
    };
  }, []);

  const activePage = menu.pages.find((page) => page.id === menu.activePageId) ?? menu.pages[0] ?? initialPage;
  const groupedCategories = useMemo(
    () => ({
      left: activePage.categories.filter((category) => category.column === "left"),
      center: activePage.categories.filter((category) => category.column === "center"),
      right: activePage.categories.filter((category) => category.column === "right"),
    }),
    [activePage.categories],
  );

  function updateMenu<K extends keyof MenuData>(key: K, value: MenuData[K]) {
    setMenu((current) => ({ ...current, [key]: value }));
  }

  function updateActivePage(update: (page: MenuPage) => MenuPage) {
    setMenu((current) => ({
      ...current,
      pages: current.pages.map((page) => page.id === current.activePageId ? update(page) : page),
    }));
  }

  function addPage() {
    const pageId = makeId();
    const categoryTemplate = activePage.categories.length ? activePage.categories : menu.pages[0]?.categories ?? [];
    setMenu((current) => ({
      ...current,
      pages: [
        ...current.pages,
        {
          id: pageId,
          name: `الصفحة ${current.pages.length + 1}`,
          categories: categoryTemplate.map((category) => ({ ...category, id: makeId() })),
          products: [],
        },
      ],
      activePageId: pageId,
    }));
  }

  function deletePage(pageId: string) {
    if (menu.pages.length <= 1) return;
    const page = menu.pages.find((item) => item.id === pageId);
    if (!page || !window.confirm(`هل تريد حذف «${page.name}» مع أقسامها وأصنافها؟`)) return;
    setMenu((current) => {
      const deletedIndex = current.pages.findIndex((item) => item.id === pageId);
      const pages = current.pages.filter((item) => item.id !== pageId);
      if (pages.length === current.pages.length) return current;
      const fallbackPage = pages[Math.max(0, deletedIndex - 1)] ?? pages[0];
      return {
        ...current,
        pages,
        activePageId: current.activePageId === pageId ? fallbackPage.id : current.activePageId,
      };
    });
  }

  function openCategoryEditor(category?: Category) {
    setEditingCategory(category ?? null);
    setCategoryForm(category ? { name: category.name, column: category.column } : { name: "", column: "left" });
    setModal("category");
  }

  function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = categoryForm.name.trim();
    if (!name) return;
    if (editingCategory) {
      updateActivePage((page) => ({
        ...page,
        categories: page.categories.map((category) =>
          category.id === editingCategory.id ? { ...category, name, column: categoryForm.column } : category,
        ),
      }));
    } else {
      const category: Category = { id: makeId(), name, column: categoryForm.column };
      updateActivePage((page) => ({ ...page, categories: [...page.categories, category] }));
    }
    setModal(null);
  }

  function deleteCategory(category: Category) {
    const products = activePage.products.filter((product) => product.categoryId === category.id).length;
    const detail = products ? ` سيتم حذف ${products} من المنتجات التابعة لها أيضًا.` : "";
    if (!window.confirm(`هل تريد حذف «${category.name}»؟${detail}`)) return;
    updateActivePage((page) => ({
      ...page,
      categories: page.categories.filter((item) => item.id !== category.id),
      products: page.products.filter((product) => product.categoryId !== category.id),
    }));
  }

  function openProductEditor(product?: Product, categoryId?: string) {
    setEditingProduct(product ?? null);
    setProductError("");
    setProductForm(
      product
        ? { categoryId: product.categoryId, name: product.name, description: product.description, price: product.price, image: product.image ?? "" }
        : emptyProduct(categoryId ?? activePage.categories[0]?.id ?? ""),
    );
    setModal("product");
  }

  async function handleProductImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setProductError("اختر ملف صورة صالحًا للمنتج.");
      return;
    }
    setProductError("");
    startCrop(file, "product");
  }

  function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = productForm.name.trim();
    const price = normalizeDigits(productForm.price.trim());
    if (!name || !price || !productForm.categoryId) {
      setProductError("أدخل اسم المنتج والسعر والفئة قبل الحفظ.");
      return;
    }
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(price)) {
      setProductError("أدخل سعرًا صحيحًا، مثل ١٢٠ أو ١٢٠٫٥٠.");
      return;
    }
    const product: Product = {
      ...productForm,
      id: editingProduct?.id ?? makeId(),
      name,
      description: productForm.description.trim(),
      price: price.replace(",", "."),
    };
    updateActivePage((page) => ({
      ...page,
      products: editingProduct
        ? page.products.map((item) => (item.id === editingProduct.id ? product : item))
        : [...page.products, product],
    }));
    setModal(null);
  }

  function deleteProduct(product: Product) {
    if (!window.confirm(`هل تريد حذف «${product.name}»؟`)) return;
    updateActivePage((page) => ({ ...page, products: page.products.filter((item) => item.id !== product.id) }));
  }

  async function handleLogo(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLogoError("اختر ملف صورة صالحًا لشعار المطعم.");
      return;
    }
    setLogoError("");
    startCrop(file, "logo");
  }

  function startCrop(file: File, target: CropTarget) {
    startCropFromSource(URL.createObjectURL(file), target);
  }

  function startCropFromSource(source: string, target: CropTarget) {
    if (cropSource.startsWith("blob:")) URL.revokeObjectURL(cropSource);
    setCropSource(source);
    setCropTarget(target);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    cropArea.current = null;
  }

  function closeCrop() {
    if (cropSource.startsWith("blob:")) URL.revokeObjectURL(cropSource);
    setCropSource("");
    setCropTarget(null);
    cropArea.current = null;
  }

  async function applyCrop() {
    if (!cropSource || !cropTarget || !cropArea.current) return;
    try {
      const image = await createCroppedImage(cropSource, cropArea.current, cropTarget === "logo");
      if (cropTarget === "logo") {
        updateMenu("logo", image);
      } else {
        setProductForm((current) => ({ ...current, image }));
      }
      closeCrop();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذّر قص الصورة.";
      if (cropTarget === "logo") setLogoError(message);
      else setProductError(message);
    }
  }

  async function exportPdf() {
    setExporting(true);
    const originalPageId = menu.activePageId;
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
      await document.fonts.ready;
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
      let displayedPageId = originalPageId;
      for (const [index, page] of menu.pages.entries()) {
        if (page.id !== displayedPageId) {
          setMenu((current) => ({ ...current, activePageId: page.id }));
          displayedPageId = page.id;
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        }
        const element = document.getElementById("menu-canvas");
        if (!element) throw new Error("تعذّر العثور على معاينة الصفحة لتصديرها.");
        const canvas = await html2canvas(element, {
          scale: 2,
          backgroundColor: "#000000",
          useCORS: true,
          logging: false,
          windowWidth: Math.max(document.documentElement.clientWidth, element.scrollWidth),
        });
        if (index > 0) pdf.addPage("a4", "landscape");
        const pageWidth = 283;
        const pageHeight = 196;
        const imageScale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
        const imageWidth = canvas.width * imageScale;
        const imageHeight = canvas.height * imageScale;
        const left = (297 - imageWidth) / 2;
        const top = (210 - imageHeight) / 2;
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", left, top, imageWidth, imageHeight, undefined, "FAST");
      }

      const fileName = (menu.restaurantName.trim() || "restaurant-menu").replace(/[<>:"/\\|?*]+/g, "-");
      pdf.save(`${fileName}-menu.pdf`);
    } catch (error) {
      setStorageMessage(error instanceof Error ? `تعذّر تصدير PDF: ${error.message}` : "تعذّر تصدير PDF. حاول مجددًا.");
    } finally {
      setMenu((current) => ({ ...current, activePageId: originalPageId }));
      setExporting(false);
    }
  }

  if (!loaded) {
    return (
      <main className="loading-screen">
        <LoaderCircle size={25} className="spin" />
        <span>جارٍ فتح قائمتك…</span>
      </main>
    );
  }

  const productForCategory = (categoryId: string) => activePage.products.filter((product) => product.categoryId === categoryId);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="app-brand" href="#" aria-label="العودة إلى منشئ القائمة">
          <span className="brand-mark"><MenuIcon size={20} strokeWidth={2.2} /></span>
          <span><strong>Menu MR X </strong><small>منيو مستر اكس</small></span>
        </a>
        <div className="topbar-right">
          <div className={`save-indicator ${saveState}`} aria-live="polite">
            {saveState === "saving" ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
            <span>{saveState === "saving" ? "جارٍ الحفظ…" : saveState === "error" ? "لم يتم الحفظ" : "تم حفظ التغييرات"}</span>
          </div>
          <button className="button button-primary export-button" onClick={exportPdf} disabled={exporting}>
            {exporting ? <LoaderCircle size={16} className="spin" /> : <Printer size={16} />}
            {exporting ? "جارٍ تجهيز PDF…" : "تصدير PDF"}
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="editor-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">مساحة العمل</p>
              <h1>صمّم قائمتك</h1>
              <p className="panel-description">أضف التفاصيل وشاهد معاينة قائمتك تتحدّث مباشرةً.</p>
            </div>
          </div>

          <section className="editor-section restaurant-section">
            <div className="section-title">
              <span className="section-number">01</span>
              <h2>بيانات المطعم</h2>
            </div>
            <div className="logo-upload-row">
              <button className={`logo-upload ${menu.logo ? "has-logo" : ""}`} onClick={() => logoInput.current?.click()} type="button" aria-label="رفع شعار المطعم أو قصّه">
                {menu.logo ? <img src={menu.logo} alt="شعار المطعم" /> : <ImagePlus size={20} />}
                <span>{menu.logo ? "تغيير / قص" : "إضافة شعار"}</span>
              </button>
              <div className="logo-hint">
                <strong>شعار المطعم</strong>
                <span>PNG أو JPG أو WebP</span>
              </div>
              {menu.logo && (
                <button
                  className="icon-button crop-existing"
                  type="button"
                  aria-label="قص الشعار الحالي"
                  title="قص الشعار الحالي"
                  onClick={() => startCropFromSource(menu.logo ?? "", "logo")}
                >
                  <Crop size={15} />
                </button>
              )}
              {menu.logo && (
                <button className="icon-button subtle" type="button" aria-label="حذف الشعار" onClick={() => updateMenu("logo", undefined)}>
                  <X size={15} />
                </button>
              )}
              <input
                ref={logoInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  void handleLogo(event.target.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
            </div>
            {logoError && <p className="field-error">{logoError}</p>}
            <label className="field-label">اسم المطعم
              <input value={menu.restaurantName} maxLength={50} onChange={(event) => updateMenu("restaurantName", event.target.value)} placeholder="مثال: مطعم مذاق البيت" />
            </label>
            <label className="field-label">عنوان القائمة
              <input value={menu.menuTitle} maxLength={48} onChange={(event) => updateMenu("menuTitle", event.target.value)} placeholder="مثال: وجبات الدجاج والمقبلات" />
            </label>
            <label className="field-label">عبارة قصيرة
              <input value={menu.tagline} maxLength={55} onChange={(event) => updateMenu("tagline", event.target.value)} placeholder="عبارة تظهر أسفل اسم المطعم" />
            </label>
          </section>

          <section className="editor-section">
            <div className="section-title">
              <span className="section-number">02</span>
              <h2>ألوان القائمة</h2>
            </div>
            <div className="color-controls">
              <ColorField label="اللون الأساسي" value={menu.primaryColor} onChange={(value) => updateMenu("primaryColor", value)} />
              <ColorField label="لون التمييز" value={menu.accentColor} onChange={(value) => updateMenu("accentColor", value)} />
            </div>
          </section>

          <section className="editor-section categories-editor">
            <div className="section-title section-title-action">
              <div className="section-title">
                <span className="section-number">03</span>
                <h2>أقسام القائمة</h2>
              </div>
              <button className="text-button" type="button" onClick={() => openCategoryEditor()}>
                <Plus size={15} /> إضافة
              </button>
            </div>
            <p className="section-helper">وزّع الأقسام على أعمدة القائمة الثلاثة.</p>
            <div className="category-list">
              {activePage.categories.map((category) => (
                <div className="category-row" key={category.id}>
                  <span className={`column-dot ${category.column}`} />
                  <span className="category-row-name" title={category.name}>{category.name}</span>
                  <span className="category-count">{productForCategory(category.id).length}</span>
                  <button className="icon-button" type="button" aria-label={`تعديل ${category.name}`} onClick={() => openCategoryEditor(category)}><Pencil size={14} /></button>
                  <button className="icon-button danger-hover" type="button" aria-label={`حذف ${category.name}`} onClick={() => deleteCategory(category)}><Trash2 size={14} /></button>
                </div>
              ))}
              {activePage.categories.length === 0 && <p className="empty-note">أضف قسمًا لبدء إنشاء قائمتك.</p>}
            </div>
          </section>

          <section className="editor-section product-editor">
            <div className="section-title section-title-action">
              <div className="section-title">
                <span className="section-number">04</span>
                <h2>أصناف القائمة</h2>
              </div>
              <button className="text-button" type="button" onClick={() => openProductEditor()} disabled={!activePage.categories.length}>
                <Plus size={15} /> إضافة
              </button>
            </div>
            <p className="section-helper">{activePage.products.length} صنف · اضغط القلم للتعديل</p>
            <div className="product-list">
              {activePage.categories.map((category) => {
                const products = productForCategory(category.id);
                if (!products.length) return null;
                return (
                  <div className="editor-product-group" key={category.id}>
                    <p className="product-group-label">{category.name}</p>
                    {products.map((product) => (
                      <div className="editor-product-row" key={product.id}>
                        <div className="editor-product-thumb">
                          {product.image ? <img src={product.image} alt="" /> : <Utensils size={15} />}
                        </div>
                        <div className="editor-product-copy">
                          <strong title={product.name}>{product.name}</strong>
                          <span>{formatPrice(product.price)}</span>
                        </div>
                        <button className="icon-button" type="button" aria-label={`تعديل ${product.name}`} onClick={() => openProductEditor(product)}><Pencil size={14} /></button>
                        <button className="icon-button danger-hover" type="button" aria-label={`حذف ${product.name}`} onClick={() => deleteProduct(product)}><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                );
              })}
              {activePage.products.length === 0 && <p className="empty-note">لا توجد أصناف بعد. أضف صنفًا لمعاينته.</p>}
            </div>
          </section>

          <section className="editor-section contact-section">
            <div className="section-title">
              <span className="section-number">05</span>
              <h2>بيانات التواصل</h2>
            </div>
            <p className="section-helper">بيانات اختيارية تظهر أسفل القائمة.</p>
            <label className="field-label">رقم الهاتف
              <input dir="ltr" value={menu.phone} maxLength={32} onChange={(event) => updateMenu("phone", event.target.value)} placeholder="01043945338" />
            </label>
            <label className="field-label">رقم واتساب
              <input dir="ltr" value={menu.secondaryPhone ?? ""} maxLength={32} onChange={(event) => updateMenu("secondaryPhone", event.target.value)} placeholder="01043945004" />
            </label>
            <label className="field-label">العنوان
              <input value={menu.address} maxLength={100} onChange={(event) => updateMenu("address", event.target.value)} placeholder="المنطقه شرق - المدينه الجديده / شارع الجامعه" />
            </label>
          </section>

          {storageMessage && <div className={`storage-message ${saveState === "error" ? "error" : ""}`} role="status">{storageMessage}</div>}
          <div className="privacy-note"><Save size={14} /><span>تُحفظ قائمتك على هذا الجهاز فقط.</span></div>
        </aside>

        <section className="preview-panel" aria-label="معاينة القائمة مباشرة">
          <div className="preview-toolbar">
            <div className="preview-heading">
              <span className="preview-eyebrow"><span className="live-dot" /> معاينة مباشرة</span>
              <h2>شكل قائمتك النهائي</h2>
            </div>
            <div className="preview-meta">
              <span><FileImage size={14} /> A4 أفقي</span>
              <span className="preview-divider" />
              <span><CircleHelp size={14} /> تتحدّث تلقائيًا</span>
            </div>
          </div>

          <nav className="menu-page-tabs" aria-label="صفحات القائمة">
            {menu.pages.map((page) => (
              <div className="menu-page-tab-group" key={page.id}>
                <button
                  className={`menu-page-tab ${page.id === activePage.id ? "active" : ""}`}
                  type="button"
                  aria-pressed={page.id === activePage.id}
                  disabled={exporting}
                  onClick={() => updateMenu("activePageId", page.id)}
                >
                  {page.name}
                </button>
                {menu.pages.length > 1 && (
                  <button
                    className="menu-page-delete"
                    type="button"
                    aria-label={`حذف ${page.name}`}
                    title={`حذف ${page.name}`}
                    disabled={exporting}
                    onClick={() => deletePage(page.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
            <button className="text-button menu-add-page" type="button" onClick={addPage} disabled={exporting}>
              <Plus size={15} /> إضافة صفحة
            </button>
          </nav>

          <div className="preview-stage">
            <article
              className="menu-paper"
              id="menu-canvas"
              style={{ "--primary": menu.primaryColor, "--accent": menu.accentColor } as React.CSSProperties}
            >
              <header className="menu-banner">
                <div className="menu-brand">
                  <div className="menu-logo">
                    {menu.logo ? <img src={menu.logo} alt="" /> : <Utensils size={25} strokeWidth={1.8} />}
                  </div>
                  <div className="menu-brand-copy">
                    <span className="menu-brand-name">{menu.restaurantName || "مطعمك"}</span>
                    <span className="menu-tagline">{menu.tagline || "محضّر بعناية"}</span>
                  </div>
                </div>
                <div className="banner-divider" />
                <h1 className="menu-headline">{menu.menuTitle || "قائمتنا"}</h1>
                <div className="banner-badge" aria-hidden="true"><i /><i /><i /></div>
              </header>

              <div className="menu-columns">
                {(["left", "center", "right"] as const).map((column) => (
                  <div className={`menu-column menu-column-${column}`} key={column}>
                    {groupedCategories[column].map((category) => (
                      <section className="menu-category" key={category.id}>
                        <h2 className="menu-category-heading"><span>{category.name}</span></h2>
                        <div className="menu-category-items">
                          {productForCategory(category.id).map((product) => (
                            <article className="menu-product" key={product.id}>
                              <div className="menu-product-image">
                                {product.image ? <img src={product.image} alt="" /> : <Utensils size={25} strokeWidth={1.55} />}
                              </div>
                              <div className="menu-product-info">
                                <h3>{product.name}</h3>
                                {product.description && <p>{product.description}</p>}
                              </div>
                              <span className="menu-product-price">{formatPrice(product.price)}</span>
                            </article>
                          ))}
                          {productForCategory(category.id).length === 0 && <p className="menu-empty-category">أضف صنفًا إلى هذا القسم</p>}
                        </div>
                      </section>
                    ))}
                    {groupedCategories[column].length === 0 && (
                      <div className="menu-column-placeholder">أضف قسمًا وضعه في هذا العمود.</div>
                    )}
                  </div>
                ))}
              </div>

              <footer
                className="menu-footer"
                style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px minmax(0, 1fr)", direction: "ltr" }}
              >
                <div className="footer-phones" dir="ltr" style={{ gridColumn: 1 }}>
                  <div className="footer-phone">
                    <Phone aria-hidden="true" />
                    <strong>{menu.phone || "01043945338"}</strong>
                  </div>
                  <div className="footer-phone">
                    <MessageCircle aria-hidden="true" />
                    <strong>{menu.secondaryPhone || "01043945004"}</strong>
                  </div>
                </div>
                <div className="menu-logo footer-logo">
                  {menu.logo && <img src={menu.logo} alt="" />}
                </div>
                <div className="footer-address" dir="rtl" style={{ gridColumn: 3 }}>
                  <MapPin aria-hidden="true" />
                  <strong>{menu.address || "المنطقه شرق - المدينه الجديده / شارع الجامعه"}</strong>
                </div>
              </footer>
            </article>
          </div>
        </section>
      </main>

      {modal && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">{modal === "category" ? "تنظيم القائمة" : "صنف من القائمة"}</p>
                <h2 id="modal-title">
                  {modal === "category" ? (editingCategory ? "تعديل القسم" : "إضافة قسم") : (editingProduct ? "تعديل الصنف" : "إضافة صنف")}
                </h2>
              </div>
              <button className="icon-button modal-close" type="button" aria-label="إغلاق النافذة" onClick={() => setModal(null)}><X size={19} /></button>
            </div>

            {modal === "category" ? (
              <form className="modal-form" onSubmit={saveCategory}>
                <label className="field-label">اسم القسم
                  <input autoFocus required maxLength={36} value={categoryForm.name} onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} placeholder="مثال: برجر المطعم المميز" />
                </label>
                <label className="field-label">مكان القسم في المعاينة
                  <span className="select-wrap"><select value={categoryForm.column} onChange={(event) => setCategoryForm((current) => ({ ...current, column: event.target.value as MenuColumn }))}>
                    <option value="left">العمود الأيمن</option><option value="center">العمود الأوسط</option><option value="right">العمود الأيسر</option>
                  </select><ChevronDown size={16} /></span>
                </label>
                <div className="modal-actions">
                  <button className="button button-secondary" type="button" onClick={() => setModal(null)}>إلغاء</button>
                  <button className="button button-primary" type="submit">{editingCategory ? "حفظ القسم" : "إضافة القسم"}</button>
                </div>
              </form>
            ) : (
              <form className="modal-form" onSubmit={saveProduct}>
                <label className="field-label">اسم الصنف
                  <input autoFocus required maxLength={48} value={productForm.name} onChange={(event) => setProductForm((current) => ({ ...current, name: event.target.value }))} placeholder="مثال: برجر الدجاج الخاص" />
                </label>
                <label className="field-label">القسم
                  <span className="select-wrap"><select required value={productForm.categoryId} onChange={(event) => setProductForm((current) => ({ ...current, categoryId: event.target.value }))}>
                    {activePage.categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
                  </select><ChevronDown size={16} /></span>
                </label>
                <label className="field-label">الوصف <span className="optional-label">اختياري</span>
                  <textarea rows={2} maxLength={90} value={productForm.description} onChange={(event) => setProductForm((current) => ({ ...current, description: event.target.value }))} placeholder="اكتب وصفًا قصيرًا وشهيًا" />
                </label>
                <div className="form-two-columns">
                  <label className="field-label">السعر
                    <div className="price-input"><input dir="ltr" required inputMode="decimal" value={productForm.price} onChange={(event) => setProductForm((current) => ({ ...current, price: event.target.value }))} placeholder="١٢٠" /><span>ج</span></div>
                  </label>
                  <div className="field-label">صورة الصنف <span className="optional-label">اختياري</span>
                    <div className="product-image-controls">
                      <button className={`product-image-upload ${productForm.image ? "has-image" : ""}`} type="button" onClick={() => productImageInput.current?.click()}>
                        {productForm.image ? <><img src={productForm.image} alt="صورة الصنف المحددة" /><span className="image-crop-overlay">تغيير الصورة</span></> : <><Upload size={15} /><span>رفع وقص الصورة</span></>}
                      </button>
                      {productForm.image && (
                        <button className="crop-existing" type="button" onClick={() => startCropFromSource(productForm.image ?? "", "product")}>
                          <Crop size={14} /> قص الصورة الحالية
                        </button>
                      )}
                    </div>
                    <input
                      ref={productImageInput}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(event) => {
                        void handleProductImage(event.target.files?.[0]);
                        event.currentTarget.value = "";
                      }}
                    />
                  </div>
                </div>
                {productError && <p className="field-error" role="alert">{productError}</p>}
                <div className="modal-actions">
                  <button className="button button-secondary" type="button" onClick={() => setModal(null)}>إلغاء</button>
                  <button className="button button-primary" type="submit">{editingProduct ? "حفظ الصنف" : "إضافة الصنف"}</button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {cropTarget && cropSource && (
        <div className="modal-backdrop crop-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCrop(); }}>
          <section className="editor-modal crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">تعديل الصورة</p>
                <h2 id="crop-title">{cropTarget === "logo" ? "قص شعار المطعم" : "قص صورة الصنف"}</h2>
              </div>
              <button className="icon-button modal-close" type="button" aria-label="إغلاق" onClick={closeCrop}><X size={19} /></button>
            </div>
            <p className="crop-instruction">حرّك الصورة لتحديد الجزء المطلوب، واستخدم شريط التكبير لضبط القص.</p>
            <div className="cropper-container">
              <Cropper
                image={cropSource}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="rect"
                showGrid
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, area) => { cropArea.current = area; }}
              />
            </div>
            <label className="zoom-control">تكبير الصورة
              <input aria-label="تكبير الصورة" type="range" min={1} max={3} step={0.05} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
            </label>
            <div className="modal-actions">
              <button className="button button-secondary" type="button" onClick={closeCrop}>إلغاء</button>
              <button className="button button-primary" type="button" onClick={() => void applyCrop()}>اعتماد القص</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="color-field">
      <span className="color-swatch" style={{ backgroundColor: value }}>
        <input aria-label={label} type="color" value={value} onChange={(event) => onChange(event.target.value)} />
      </span>
      <span><strong>{label}</strong><small>{value.toUpperCase()}</small></span>
    </label>
  );
}

export default App;
