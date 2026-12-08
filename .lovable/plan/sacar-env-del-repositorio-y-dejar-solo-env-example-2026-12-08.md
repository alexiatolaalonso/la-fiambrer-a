# Sacar `.env` del repositorio y dejar solo `.env.example`

## Qué cambia
- El archivo `.env` deja de guardarse en el repositorio, pero se queda en el entorno para que la vista previa siga funcionando.
- Solo `.env.example` (con valores de prueba) queda documentado en el repositorio.
- No se rotan claves: las que había son la clave pública y el identificador del proyecto, que ya viajan al navegador; la clave privada nunca estuvo ahí.

## Pasos
1. Añadir `.env` y `.env.*` al `.gitignore`, con excepción `!.env.example`.
2. Quitar `.env` del control de versiones sin borrarlo del disco (`git rm --cached .env`).
3. Añadir en el README una sección «Variables de entorno»: copiar `.env.example` a `.env` y rellenar valores.
4. Añadir a AGENTS.md la regla: `.env` no se versiona; solo `.env.example`.
5. Comprobar que la vista previa sigue cargando y hacer commit.

## Nota técnica
El historial anterior de git seguirá conteniendo el `.env` antiguo; reescribir el historial no es posible desde aquí, y como solo contiene valores públicos no es necesario.
