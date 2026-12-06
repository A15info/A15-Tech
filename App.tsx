import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { ProductShowcase } from './components/ProductShowcase';
import { FirmwareDatabase } from './components/FirmwareDatabase';
import { HardwareFlasher } from './components/HardwareFlasher';
import { UploadFirmwareModal } from './components/UploadFirmwareModal';
import { CartDrawer, type BagEntry } from './components/CartDrawer';
import type {
  FileKind,
  FirmwareRecord,
  OrderRecord,
  ProductInfo,
  ProductVariant,
} from './types';

export default function App() {
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [productLoading, setProductLoading] = useState<boolean>(true);

  const [firmwareList, setFirmwareList] = useState<FirmwareRecord[]>([]);
  const [firmwareLoading, setFirmwareLoading] = useState<boolean>(true);
  const [firmwareError, setFirmwareError] = useState<string | null>(null);

  const [selectedFirmware, setSelectedFirmware] = useState<FirmwareRecord | null>(null);
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [uploadKind, setUploadKind] = useState<FileKind>('database');

  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<BagEntry[]>([]);

  const loadData = useCallback(async () => {
    setProductLoading(true);
    setFirmwareLoading(true);
    setFirmwareError(null);

    try {
      const [prodRes, fwRes] = await Promise.all([
        fetch('/api/product'),
        fetch('/api/firmware'),
      ]);

      if (prodRes.ok) {
        const prodData = (await prodRes.json()) as ProductInfo;
        setProduct(prodData);
      }

      if (!fwRes.ok) {
        throw new Error('Unable to load files.');
      }
      const fwData = (await fwRes.json()) as FirmwareRecord[];
      setFirmwareList(fwData);
      setSelectedFirmware((prev) => prev ?? fwData[0] ?? null);
    } catch (err) {
      setFirmwareError(
        err instanceof Error ? err.message : 'Failed to connect to A15 server.'
      );
    } finally {
      setProductLoading(false);
      setFirmwareLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const databaseItems = useMemo(
    () => firmwareList.filter((item) => item.kind === 'database'),
    [firmwareList]
  );

  const firmwareItems = useMemo(
    () => firmwareList.filter((item) => item.kind === 'firmware'),
    [firmwareList]
  );

  const handleAddToBag = (variant: ProductVariant, quantity: number) => {
    setBagItems((prev) => {
      const existing = prev.find((item) => item.variant.id === variant.id);
      if (existing) {
        return prev.map((item) =>
          item.variant.id === variant.id
            ? { ...item, quantity: Math.min(variant.inStock, item.quantity + quantity) }
            : item
        );
      }
      return [...prev, { variant, quantity }];
    });
    setBagOpen(true);
  };

  const handleUpdateBagQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setBagItems((prev) => prev.filter((item) => item.variant.id !== variantId));
      return;
    }
    setBagItems((prev) =>
      prev.map((item) =>
        item.variant.id === variantId
          ? { ...item, quantity: Math.min(item.variant.inStock, quantity) }
          : item
      )
    );
  };

  const handleRemoveBagItem = (variantId: string) => {
    setBagItems((prev) => prev.filter((item) => item.variant.id !== variantId));
  };

  const handleOrderCompleted = (_order: OrderRecord) => {
    setBagItems([]);
    void fetch('/api/product')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProductInfo | null) => {
        if (data) setProduct(data);
      });
  };

  const handleSelectForFlash = (fw: FirmwareRecord) => {
    setSelectedFirmware(fw);
    const el = document.getElementById('flasher');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenUpload = (kind: FileKind) => {
    setUploadKind(kind);
    setUploadOpen(true);
  };

  const handleUploaded = (created: FirmwareRecord) => {
    setFirmwareList((prev) => [created, ...prev]);
    setSelectedFirmware(created);
  };

  const handleDeleteFirmware = async (id: string) => {
    const res = await fetch(`/api/firmware/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setFirmwareList((prev) => prev.filter((item) => item.id !== id));
      if (selectedFirmware?.id === id) {
        setSelectedFirmware(null);
      }
    }
  };

  const handleFlashRecorded = (updated: FirmwareRecord) => {
    setFirmwareList((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const totalBagCount = bagItems.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-[#08080A] text-[#F4F4F5]">
        <Navbar bagCount={totalBagCount} onOpenBag={() => setBagOpen(true)} />

        <main>
          <ProductShowcase
            product={product}
            loading={productLoading}
            onAddToBag={handleAddToBag}
          />

          <FirmwareDatabase
            sectionId="databases"
            title="IR Databases"
            subtitle="Compressed infrared signal databases ready to install onto your A15."
            actionLabel="Install"
            selectedLabel="Ready to Install"
            uploadLabel="Upload Database"
            searchPlaceholder="Search databases..."
            items={databaseItems}
            loading={firmwareLoading}
            error={firmwareError}
            selectedFirmwareId={selectedFirmware?.id ?? null}
            onSelectForFlash={handleSelectForFlash}
            onOpenUpload={() => handleOpenUpload('database')}
            onDeleteFirmware={handleDeleteFirmware}
            onRetryLoad={() => void loadData()}
          />

          <FirmwareDatabase
            sectionId="firmware"
            title="Firmware"
            subtitle="Base controller firmware builds for your A15 board."
            actionLabel="Flash"
            selectedLabel="Ready to Flash"
            uploadLabel="Upload Firmware"
            searchPlaceholder="Search firmware..."
            items={firmwareItems}
            loading={firmwareLoading}
            error={firmwareError}
            selectedFirmwareId={selectedFirmware?.id ?? null}
            onSelectForFlash={handleSelectForFlash}
            onOpenUpload={() => handleOpenUpload('firmware')}
            onDeleteFirmware={handleDeleteFirmware}
            onRetryLoad={() => void loadData()}
          />

          <HardwareFlasher
            selectedFirmware={selectedFirmware}
            onFlashRecorded={handleFlashRecorded}
          />
        </main>

        <footer className="border-t border-white/10">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-7 sm:px-6 sm:py-8 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="font-display font-semibold text-white">A15</span>
              <span aria-hidden="true">·</span>
              <span>Hardware, IR Databases &amp; Firmware</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href="#product" className="py-1 hover:text-zinc-200 transition-colors">
                Product
              </a>
              <a href="#databases" className="py-1 hover:text-zinc-200 transition-colors">
                Databases
              </a>
              <a href="#firmware" className="py-1 hover:text-zinc-200 transition-colors">
                Firmware
              </a>
              <a href="#flasher" className="py-1 hover:text-zinc-200 transition-colors">
                Flasher
              </a>
            </div>
          </div>
        </footer>

        <UploadFirmwareModal
          open={uploadOpen}
          defaultKind={uploadKind}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
        />

        <CartDrawer
          open={bagOpen}
          items={bagItems}
          onClose={() => setBagOpen(false)}
          onUpdateQuantity={handleUpdateBagQuantity}
          onRemoveItem={handleRemoveBagItem}
          onOrderCompleted={handleOrderCompleted}
        />
      </div>
    </MotionConfig>
  );
}
