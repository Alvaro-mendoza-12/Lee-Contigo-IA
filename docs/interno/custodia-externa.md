# Custodia externa cifrada de LeeContigo

El respaldo y el simulacro locales se mantienen en [Operación de la beta](operacion-beta.md). Este temporizador opcional copia el CMS más reciente, de hasta 24 horas, a un almacenamiento aprobado fuera del servidor de cuentas. El destino debe ofrecer enlaces duros y sincronización de archivos y directorios. Prepara el montaje para que vuelva después de reiniciar y valida que el almacenamiento físico sea independiente. La clave privada de recuperación queda fuera de esta instalación.

## Instalación en el servidor de LeeContigo

Una vez elegido y montado el destino, desde la revisión aprobada del repositorio y como el usuario que ya opera los respaldos locales:

```bash
bash operaciones/instalar-custodia.sh /ruta/al/montaje
```

El instalador comprueba el montaje y registra las dos unidades de usuario. La primera ejecución debe hacerse cuando el almacenamiento y la transferencia estén aprobados. Si ya se había instalado la custodia para otro destino, detén su servicio y deshabilita su temporizador antes de cambiar la configuración.

```bash
systemctl --user start leecontigo-beta-custodia.service
journalctl --user -u leecontigo-beta-custodia.service -n 30 --no-pager
systemctl --user enable --now leecontigo-beta-custodia.timer
systemctl --user list-timers leecontigo-beta-custodia.timer
```

El temporizador se ejecuta a las 00:45 y 12:45 UTC, treinta minutos después de las copias locales. `Custodia externa: copiada` confirma que el servidor comparó el tamaño y SHA-256 de ambos CMS y publicó el archivo en el destino. `ya_presente` indica que comprobó una copia idéntica. Un conflicto de nombre interrumpe la publicación y conserva la copia existente.

## Montaje ausente o cambiado

Cada ejecución comprueba en `/proc` que su directorio de trabajo sigue siendo el punto de montaje configurado, con el mismo origen y tipo, en un dispositivo distinto del directorio de respaldos. Las escrituras relativas a ese directorio conservan la referencia al montaje verificado incluso si la ruta queda cubierta o desmontada durante la copia. Si no está montado al comenzar, el servicio falla antes de transferir el CMS y el respaldo local queda disponible. Revisa `journalctl`, restaura el montaje y repite la ejecución del servicio. Si cambia el proveedor o recurso, aprueba y registra el nuevo montaje antes de reactivar el temporizador.

Para pausar nuevas transferencias, ejecuta `systemctl --user disable --now leecontigo-beta-custodia.timer` y `systemctl --user stop leecontigo-beta-custodia.service`.
