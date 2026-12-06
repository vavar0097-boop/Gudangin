import { LocationType, UserRole } from "@/generated/prisma/enums";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import {
  canManageCatalogue,
  canManageCustomers,
  canManageLocations,
  canManageWarehouses,
} from "@/lib/master-data-permissions";
import { getPrismaClient } from "@/lib/prisma";

type MasterDataPageProps = {
  searchParams: Promise<{ created?: string; error?: string }>;
};

const locationLabels: Record<LocationType, string> = {
  STORAGE: "Penyimpanan",
  RECEIVING: "Penerimaan",
  SHIPPING: "Pengiriman",
  QUARANTINE: "Karantina",
  RETURNS: "Retur",
};

const errorMessages: Record<string, string> = {
  "duplicate-category": "Kategori dengan nama dan induk tersebut sudah ada.",
  "duplicate-customer": "Kode pelanggan sudah digunakan.",
  "duplicate-location": "Kode lokasi tersebut sudah ada di gudang ini.",
  "duplicate-product": "SKU atau barcode sudah digunakan.",
  "duplicate-unit": "Kode satuan sudah digunakan.",
  "duplicate-warehouse": "Kode gudang sudah digunakan.",
  "invalid-category": "Periksa kembali nama kategori dan kategori induknya.",
  "invalid-customer": "Periksa kembali data pelanggan yang dimasukkan.",
  "invalid-location": "Periksa kembali gudang, kode, dan tipe lokasi.",
  "invalid-product": "Periksa kembali SKU, nama, harga, barcode, dan titik pemesanan.",
  "invalid-product-category": "Kategori produk tidak valid atau sudah nonaktif.",
  "invalid-product-unit": "Pilih satuan aktif yang valid.",
  "invalid-unit": "Periksa kembali kode, nama, dan presisi satuan (0–6).",
  "invalid-warehouse": "Periksa kembali kode, nama, dan alamat gudang.",
};

const successMessages: Record<string, string> = {
  category: "Kategori berhasil ditambahkan.",
  customer: "Pelanggan berhasil ditambahkan.",
  location: "Lokasi berhasil ditambahkan.",
  product: "Produk berhasil ditambahkan.",
  unit: "Satuan berhasil ditambahkan.",
  warehouse: "Gudang berhasil ditambahkan.",
};

export default async function MasterDataPage({ searchParams }: MasterDataPageProps) {
  await connection();
  if (!process.env.DATABASE_URL) {
    redirect("/");
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/sign-in");
  }

  const prisma = getPrismaClient();
  const [units, categories, products, customers, warehouses, params] =
    await Promise.all([
      prisma.unitOfMeasure.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        take: 100,
        select: { id: true, code: true, name: true, decimalPlaces: true },
      }),
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        take: 100,
        select: { id: true, name: true, parent: { select: { name: true } } },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        take: 100,
        select: {
          sku: true,
          name: true,
          defaultUnitPrice: true,
          category: { select: { name: true } },
          unitOfMeasure: { select: { code: true, name: true } },
        },
      }),
      prisma.customer.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        take: 100,
        select: {
          code: true,
          name: true,
          email: true,
          phone: true,
          paymentTermDays: true,
        },
      }),
      prisma.warehouse.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        take: 50,
        select: {
          id: true,
          code: true,
          name: true,
          address: true,
          locations: {
            where: { isActive: true },
            orderBy: { code: "asc" },
            select: { code: true, name: true, type: true },
          },
        },
      }),
      searchParams,
    ]);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand-lockup" href="/">
          <span className="brand-mark">G</span>
          <span>
            gudang<span className="brand-accent">in</span>
          </span>
        </Link>
        <div className="master-data-header-actions">
          {user.role === UserRole.OWNER && (
            <Link className="secondary-button users-back" href="/users">Akun staf</Link>
          )}
          <Link className="secondary-button users-back" href="/">Dashboard</Link>
        </div>
      </header>

      <section className="dashboard-content">
        <p className="eyebrow">DATA OPERASIONAL</p>
        <h1>Data master</h1>
        <p className="dashboard-intro">
          Siapkan satuan, katalog, pelanggan, dan lokasi sebelum transaksi stok
          dimulai.
        </p>

        {params.created && successMessages[params.created] && (
          <p className="auth-success master-data-notice" role="status">
            {successMessages[params.created]}
          </p>
        )}
        {params.error && (
          <p className="auth-error master-data-notice" role="alert">
            {errorMessages[params.error] ?? "Tidak bisa menyimpan data."}
          </p>
        )}

        <div className="master-data-grid">
          {canManageCatalogue(user.role) && (
            <section className="master-data-section">
              <h2>Satuan ukuran</h2>
              <p>Gunakan satuan dasar yang dipakai untuk semua stok produk.</p>
              <form className="auth-form" action="/api/master-data/units" method="post">
                <label>
                  Kode satuan
                  <input autoComplete="off" maxLength={12} name="code" required />
                </label>
                <label>
                  Nama satuan
                  <input autoComplete="off" maxLength={100} name="name" required />
                </label>
                <label>
                  Angka desimal
                  <input
                    defaultValue="0"
                    max="6"
                    min="0"
                    name="decimalPlaces"
                    required
                    type="number"
                  />
                </label>
                <button className="primary-button auth-submit" type="submit">
                  Tambah satuan
                </button>
              </form>
              <MasterDataList
                empty="Belum ada satuan."
                rows={units.map((unit) => ({
                  key: unit.id,
                  title: `${unit.code} — ${unit.name}`,
                  detail: `${unit.decimalPlaces} angka desimal`,
                }))}
              />
            </section>
          )}

          {canManageCatalogue(user.role) && (
            <section className="master-data-section">
              <h2>Kategori produk</h2>
              <p>Kategori bersifat opsional dan bisa disusun bertingkat.</p>
              <form className="auth-form" action="/api/master-data/categories" method="post">
                <label>
                  Nama kategori
                  <input autoComplete="off" maxLength={100} name="name" required />
                </label>
                <label>
                  Kategori induk
                  <select defaultValue="" name="parentId">
                    <option value="">Tanpa induk</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.parent ? `${category.parent.name} / ` : ""}
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary-button auth-submit" type="submit">
                  Tambah kategori
                </button>
              </form>
              <MasterDataList
                empty="Belum ada kategori."
                rows={categories.map((category) => ({
                  key: category.id,
                  title: category.name,
                  detail: category.parent?.name ?? "Kategori utama",
                }))}
              />
            </section>
          )}

          <section className="master-data-section">
            <h2>Produk</h2>
            <p>SKU unik; jumlah stok memakai satuan dasar produk.</p>
            {canManageCatalogue(user.role) && (
              units.length === 0 ? (
                <p className="master-data-empty">
                  Tambahkan satuan terlebih dahulu untuk mulai membuat produk.
                </p>
              ) : (
                <form className="auth-form" action="/api/master-data/products" method="post">
                  <label>
                    SKU
                    <input autoComplete="off" maxLength={40} name="sku" required />
                  </label>
                  <label>
                    Nama produk
                    <input autoComplete="off" maxLength={160} name="name" required />
                  </label>
                  <label>
                    Satuan dasar
                    <select defaultValue="" name="unitOfMeasureId" required>
                      <option disabled value="">Pilih satuan</option>
                      {units.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.code} — {unit.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Kategori
                    <select defaultValue="" name="categoryId">
                      <option value="">Tanpa kategori</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Barcode
                    <input autoComplete="off" maxLength={128} name="barcode" />
                  </label>
                  <label>
                    Harga default (IDR)
                    <input
                      inputMode="decimal"
                      max="9999999999999999.99"
                      min="0"
                      name="defaultUnitPrice"
                      step="0.01"
                      type="number"
                    />
                  </label>
                  <label>
                    Titik pemesanan ulang
                    <input
                      defaultValue="0"
                      inputMode="decimal"
                      min="0"
                      name="reorderPoint"
                      step="0.001"
                      type="number"
                    />
                  </label>
                  <label>
                    Deskripsi
                    <textarea maxLength={4000} name="description" rows={2} />
                  </label>
                  <button className="primary-button auth-submit" type="submit">
                    Tambah produk
                  </button>
                </form>
              )
            )}
            <MasterDataList
              empty="Belum ada produk."
              rows={products.map((product) => ({
                key: product.sku,
                title: `${product.sku} — ${product.name}`,
                detail: `${product.category?.name ?? "Tanpa kategori"} · ${product.unitOfMeasure.code}`,
                trailing:
                  product.defaultUnitPrice === null
                    ? "Harga belum diatur"
                    : `Rp ${product.defaultUnitPrice.toString()}`,
              }))}
            />
          </section>

          <section className="master-data-section">
            <h2>Pelanggan</h2>
            <p>Data kontak dan termin pembayaran untuk pesanan serta invoice.</p>
            {canManageCustomers(user.role) && (
              <form className="auth-form" action="/api/master-data/customers" method="post">
                <label>
                  Kode pelanggan
                  <input autoComplete="off" maxLength={40} name="code" required />
                </label>
                <label>
                  Nama pelanggan
                  <input autoComplete="organization" maxLength={160} name="name" required />
                </label>
                <label>
                  Email
                  <input autoComplete="email" maxLength={254} name="email" type="email" />
                </label>
                <label>
                  Nomor telepon
                  <input autoComplete="tel" maxLength={40} name="phone" />
                </label>
                <label>
                  NPWP / ID pajak
                  <input autoComplete="off" maxLength={60} name="taxId" />
                </label>
                <label>
                  Termin pembayaran (hari)
                  <input
                    defaultValue="0"
                    max="3650"
                    min="0"
                    name="paymentTermDays"
                    required
                    type="number"
                  />
                </label>
                <label>
                  Limit kredit (IDR)
                  <input
                    defaultValue="0"
                    inputMode="decimal"
                    min="0"
                    name="creditLimit"
                    required
                    step="0.01"
                    type="number"
                  />
                </label>
                <label>
                  Alamat tagihan
                  <textarea maxLength={4000} name="billingAddress" rows={2} />
                </label>
                <label>
                  Alamat pengiriman
                  <textarea maxLength={4000} name="shippingAddress" rows={2} />
                </label>
                <button className="primary-button auth-submit" type="submit">
                  Tambah pelanggan
                </button>
              </form>
            )}
            <MasterDataList
              empty="Belum ada pelanggan."
              rows={customers.map((customer) => ({
                key: customer.code,
                title: `${customer.code} — ${customer.name}`,
                detail: [customer.email, customer.phone].filter(Boolean).join(" · ") || "Kontak belum diatur",
                trailing: `Termin ${customer.paymentTermDays} hari`,
              }))}
            />
          </section>

          <section className="master-data-section master-data-warehouse-section">
            <h2>Gudang dan lokasi</h2>
            <p>Lokasi dipakai untuk saldo stok, penerimaan, dan picking.</p>
            {canManageWarehouses(user.role) && (
              <form className="auth-form" action="/api/master-data/warehouses" method="post">
                <label>
                  Kode gudang
                  <input autoComplete="off" maxLength={40} name="code" required />
                </label>
                <label>
                  Nama gudang
                  <input autoComplete="off" maxLength={120} name="name" required />
                </label>
                <label>
                  Alamat
                  <textarea maxLength={4000} name="address" rows={2} />
                </label>
                <button className="primary-button auth-submit" type="submit">
                  Tambah gudang
                </button>
              </form>
            )}

            {canManageLocations(user.role) && warehouses.length > 0 && (
              <form className="auth-form" action="/api/master-data/locations" method="post">
                <label>
                  Gudang
                  <select defaultValue="" name="warehouseId" required>
                    <option disabled value="">Pilih gudang</option>
                    {warehouses.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.code} — {warehouse.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Kode lokasi
                  <input autoComplete="off" maxLength={24} name="code" required />
                </label>
                <label>
                  Nama lokasi (opsional)
                  <input autoComplete="off" maxLength={100} name="name" />
                </label>
                <label>
                  Tipe lokasi
                  <select defaultValue={LocationType.STORAGE} name="type" required>
                    {Object.entries(locationLabels).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </label>
                <button className="primary-button auth-submit" type="submit">
                  Tambah lokasi
                </button>
              </form>
            )}

            <div className="master-data-list">
              {warehouses.length === 0 ? (
                <p className="master-data-empty">Belum ada gudang.</p>
              ) : (
                warehouses.map((warehouse) => (
                  <div className="master-data-row master-data-warehouse" key={warehouse.id}>
                    <div>
                      <strong>{warehouse.code} — {warehouse.name}</strong>
                      <small>{warehouse.address ?? "Alamat belum diatur"}</small>
                      {warehouse.locations.map((location) => (
                        <small className="master-data-location" key={location.code}>
                          {location.code}{location.name ? ` — ${location.name}` : ""} · {locationLabels[location.type]}
                        </small>
                      ))}
                    </div>
                    <span>{warehouse.locations.length} lokasi</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

function MasterDataList({
  empty,
  rows,
}: {
  empty: string;
  rows: Array<{ key: string; title: string; detail: string; trailing?: string }>;
}) {
  if (rows.length === 0) {
    return <p className="master-data-empty">{empty}</p>;
  }

  return (
    <div className="master-data-list">
      {rows.map((row) => (
        <div className="master-data-row" key={row.key}>
          <div>
            <strong>{row.title}</strong>
            <small>{row.detail}</small>
          </div>
          {row.trailing && <span>{row.trailing}</span>}
        </div>
      ))}
    </div>
  );
}
