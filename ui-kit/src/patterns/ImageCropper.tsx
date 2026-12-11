import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type Cropper from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import { Spinner } from '../feedback/Spinner';
import { Button } from '../forms/Button';
import { IconButton } from '../forms/IconButton';
import { cn } from '../utils/cn';
import {
  IMAGE_CROP_OUTPUT_SIDES,
  imageCropFileName,
  imageCropOutputType,
  isWholeImage,
} from './imageCrop';
import styles from './ImageCropper.module.css';

export interface ImageCropperProps {
  /** The picked picture. */
  file: File;
  /** What the picture is, for screen readers, e.g. "logo". */
  label: string;
  /** Largest file handed to `onConfirm`, in bytes. */
  maxBytes: number;
  confirmLabel?: string;
  /** True while the caller is sending the picture: the buttons wait. */
  busy?: boolean;
  /**
   * The picture to send: the picked file itself when nothing was changed, else the trimmed
   * (and turned) picture as a new PNG or JPEG.
   */
  onConfirm: (file: File) => void;
  onCancel: () => void;
  className?: string;
}

/** How much one press of a zoom button, or of + and -, changes the size. */
const ZOOM_STEP = 0.25;

/** The picture can be enlarged to this many times the size at which it fits the frame. */
const MAX_ZOOM = 8;

/** Pixels one arrow key press moves the picture or resizes the selection. */
const KEY_STEP = 10;

const JPEG_QUALITY = 0.92;

/** The picture at the largest size that fits the frame, in the middle of it. */
function fitPicture(cropper: Cropper): number {
  const frame = cropper.getContainerData();
  const image = cropper.getImageData();
  const sideways = Math.abs(image.rotate ?? 0) % 180 === 90;
  const width = sideways ? image.naturalHeight : image.naturalWidth;
  const height = sideways ? image.naturalWidth : image.naturalHeight;
  const ratio = Math.min(frame.width / width, frame.height / height);
  cropper.zoomTo(ratio);
  const canvas = cropper.getCanvasData();
  cropper.setCanvasData({
    left: (frame.width - canvas.width) / 2,
    top: (frame.height - canvas.height) / 2,
  });
  return ratio;
}

function selectWholePicture(cropper: Cropper): void {
  const canvas = cropper.getCanvasData();
  cropper.setCropBoxData({
    left: canvas.left,
    top: canvas.top,
    width: canvas.width,
    height: canvas.height,
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, JPEG_QUALITY));
}

/**
 * Trim, turn and zoom a picked picture before it is sent. Drag a corner or an edge to trim, drag
 * the picture to move it under the selection, pinch or use the buttons to zoom. Arrow keys move
 * the picture, Shift with an arrow key resizes the selection, + and - zoom.
 *
 * Nothing is sent from here: `onConfirm` receives the file to send. The cropping library is
 * loaded only when this is shown.
 */
export function ImageCropper({
  file,
  label,
  maxBytes,
  confirmLabel = 'Use picture',
  busy = false,
  onConfirm,
  onCancel,
  className,
}: ImageCropperProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const cropperRef = useRef<Cropper | null>(null);
  const fitRatioRef = useRef(0);
  const [src, setSrc] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    setProblem(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const image = imageRef.current;
    if (!image || !src) return;
    let cancelled = false;
    let cropper: Cropper | null = null;
    void import('cropperjs').then(({ default: CropperLibrary }) => {
      if (cancelled) return;
      cropper = new CropperLibrary(image, {
        // the selection stays inside the picture, and the picture always covers the selection
        viewMode: 1,
        // dragging anywhere but a corner or an edge moves the picture
        dragMode: 'move',
        cropBoxMovable: false,
        autoCropArea: 1,
        background: false,
        guides: false,
        center: false,
        highlight: false,
        scalable: false,
        toggleDragModeOnDblclick: false,
        minCropBoxWidth: 24,
        minCropBoxHeight: 24,
        ready() {
          if (cancelled || !cropper) return;
          const canvas = cropper.getCanvasData();
          fitRatioRef.current = canvas.width / canvas.naturalWidth;
          setReady(true);
        },
        zoom(event) {
          const { ratio, oldRatio } = event.detail;
          if (ratio > oldRatio && ratio > fitRatioRef.current * MAX_ZOOM) event.preventDefault();
        },
      });
      cropperRef.current = cropper;
    });
    return () => {
      cancelled = true;
      cropper?.destroy();
      cropperRef.current = null;
      setReady(false);
    };
  }, [src]);

  const locked = !ready || busy || working;

  const turn = (degrees: number) => {
    const cropper = cropperRef.current;
    if (!cropper || locked) return;
    // Without a selection the picture is free to be refitted; the whole turned picture is then
    // selected again.
    cropper.clear();
    cropper.rotate(degrees);
    fitRatioRef.current = fitPicture(cropper);
    cropper.crop();
    selectWholePicture(cropper);
  };

  const zoom = (step: number) => {
    if (!locked) cropperRef.current?.zoom(step);
  };

  const reset = () => {
    const cropper = cropperRef.current;
    if (!cropper || locked) return;
    cropper.reset();
    const canvas = cropper.getCanvasData();
    fitRatioRef.current = canvas.width / canvas.naturalWidth;
  };

  const resizeSelection = (width: number, height: number) => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    const box = cropper.getCropBoxData();
    cropper.setCropBoxData({ width: box.width + width, height: box.height + height });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const cropper = cropperRef.current;
    if (!cropper || locked) return;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const arrow = arrows[event.key];
    if (arrow) {
      event.preventDefault();
      if (event.shiftKey) resizeSelection(arrow[0], arrow[1]);
      else cropper.move(arrow[0], arrow[1]);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoom(ZOOM_STEP);
    } else if (event.key === '-') {
      event.preventDefault();
      zoom(-ZOOM_STEP);
    }
  };

  const confirm = async () => {
    const cropper = cropperRef.current;
    if (!cropper || locked) return;
    const image = cropper.getImageData();
    if (isWholeImage(cropper.getData(true), image.naturalWidth, image.naturalHeight)) {
      onConfirm(file);
      return;
    }
    setWorking(true);
    setProblem(null);
    try {
      const type = imageCropOutputType(file.type);
      for (const side of IMAGE_CROP_OUTPUT_SIDES) {
        const canvas = cropper.getCroppedCanvas({
          maxWidth: side,
          maxHeight: side,
          imageSmoothingQuality: 'high',
          // a JPEG has no see-through pixels: anything empty is paper white
          ...(type === 'image/jpeg' ? { fillColor: '#ffffff' } : {}),
        });
        const blob = canvas ? await toBlob(canvas, type) : null;
        if (blob && blob.size <= maxBytes) {
          onConfirm(new File([blob], imageCropFileName(file.name, type), { type }));
          return;
        }
      }
      setProblem('This picture is too detailed to send. Trim it smaller or choose another file.');
    } catch {
      setProblem('This picture could not be trimmed. Choose another file.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className={cn(styles.root, className)} role="group" aria-label={`Trim the ${label}`}>
      <div
        className={styles.stage}
        tabIndex={0}
        role="application"
        aria-label={`The ${label} picture. Arrow keys move it. Shift and an arrow key resize the selection. Plus and minus zoom.`}
        onKeyDown={handleKeyDown}
      >
        {/* The picture is laid out inside this frame; the stage's padding around it leaves
            room for the corner handles of a selection that reaches the picture's edge. */}
        <div className={styles.frame}>
          {src ? (
            <img
              ref={imageRef}
              src={src}
              alt=""
              className={styles.image}
              onError={() => setProblem('This picture could not be opened. Choose another file.')}
            />
          ) : null}
        </div>
        {!ready && !problem ? (
          <div className={styles.loading}>
            <Spinner size="sm" />
          </div>
        ) : null}
      </div>

      <div className={styles.toolbar} role="toolbar" aria-label="Picture tools">
        <IconButton size="sm" label="Turn left" disabled={locked} onClick={() => turn(-90)}>
          <RotateCcw size={16} aria-hidden />
        </IconButton>
        <IconButton size="sm" label="Turn right" disabled={locked} onClick={() => turn(90)}>
          <RotateCw size={16} aria-hidden />
        </IconButton>
        <span className={styles.toolbarGap} aria-hidden />
        <IconButton size="sm" label="Zoom out" disabled={locked} onClick={() => zoom(-ZOOM_STEP)}>
          <ZoomOut size={16} aria-hidden />
        </IconButton>
        <IconButton size="sm" label="Zoom in" disabled={locked} onClick={() => zoom(ZOOM_STEP)}>
          <ZoomIn size={16} aria-hidden />
        </IconButton>
        <span className={styles.toolbarGap} aria-hidden />
        <Button size="sm" variant="ghost" disabled={locked} onClick={reset}>
          Reset
        </Button>
      </div>

      <p className={styles.hint}>Drag the corners to trim. Drag the picture to move it.</p>

      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Button
          size="sm"
          loading={busy || working}
          disabled={locked}
          onClick={() => void confirm()}
        >
          {confirmLabel}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy || working} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
