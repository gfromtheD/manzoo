# Vídeo de la tele de la portada

`public/videos/landing/compartir-tele.mp4` es la foto `base.png` con **nuestra portada real** encajada en la pantalla
de la tele (en perspectiva) y la cabeza del chico y el pelo de la chica recortados por delante. Lleva grabado el texto
de la portada, así que **si cambia el texto del titular o del subtítulo hay que volver a generarlo**.

Requisitos: el servidor de desarrollo en `http://localhost:3000`, Python con `opencv-python` y `numpy`, y `ffmpeg`.
Trabaja en una carpeta temporal (por ejemplo `/tmp/manzoo-tv`, con `base.png` copiada dentro y una subcarpeta `frames/`):

```bash
python matte.py                                     # recorte de cabezas -> occluder.npy
node record.cjs <ruta-del-repo> <carpeta>/frames    # graba 13,5 s de la portada a 1600x800
python composite.py still                           # poster.png (primer fotograma, para revisar)
python composite.py video                           # master.mkv: bucle de 12 s (un ciclo completo de palabras)
ffmpeg -i master.mkv -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart compartir-tele.mp4
ffmpeg -i poster.png -c:v libwebp -quality 88 compartir-tele-pantalla.webp
```

Copia el `.mp4` a `public/videos/landing/` y el `.webp` a `public/images/landing/`, y sube el `?v=` de la dirección
del vídeo en `components/ui/landing-hero.tsx` para que el navegador no use el antiguo.

## Foto fija de la tele (`compartir-tele-inicio.webp`)

Inicio real entrando como invitado, con una fila «Continuar viendo» añadida en la captura (los invitados no tienen
historial, así que no les sale): copia de «Recién llegados» con las barras de progreso de las tarjetas.

```bash
node shot-inicio-continuar.cjs <ruta-del-repo> <carpeta> [n.º de portada 1-8]   # inicio-final.png (2400x1200)
python -c "import cv2; cv2.imwrite('cap-1600.png', cv2.resize(cv2.imread('inicio-final.png'), (1600, 800), interpolation=cv2.INTER_AREA))"
python matte.py && python composite.py image cap-1600.png tele.png
ffmpeg -i tele.png -c:v libwebp -quality 88 compartir-tele-inicio.webp
```

Cópiala a `public/images/landing/` y sube su `?v=` en `components/ui/landing-hero.tsx`.
