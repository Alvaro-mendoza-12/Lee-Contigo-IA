"""Compare snapshots on the beta host. All checks stay inside SQLite."""
import pathlib
import re
import sqlite3
import sys


def compare(previous, current, migration):
    uri = lambda path: pathlib.Path(path).resolve().as_uri() + "?mode=ro"
    db = sqlite3.connect(uri(previous), uri=True, timeout=10)
    try:
        db.execute("ATTACH DATABASE ? AS candidate", (uri(current),))
        db.execute("PRAGMA query_only=on")
        for schema in ["main", "candidate"]:
            if (db.execute(f"PRAGMA {schema}.application_id").fetchone() != (0x4C434941,)
                or db.execute(f"PRAGMA {schema}.integrity_check").fetchall() != [("ok",)]
                or db.execute(f"PRAGMA {schema}.foreign_key_check").fetchone()):
                raise ValueError("identidad_o_integridad")
        def tables(schema):
            return {r[0] for r in db.execute(
                f"SELECT name FROM {schema}.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
        before, after = tables("main"), tables("candidate")
        if not before <= after or (not migration and before != after):
            raise ValueError("tablas_incompatibles")
        old_version = db.execute("PRAGMA main.user_version").fetchone()[0]
        new_version = db.execute("PRAGMA candidate.user_version").fetchone()[0]
        if not (1 <= old_version <= new_version <= 20) or (not migration and old_version != new_version):
            raise ValueError("version_incompatible")
        to_v4 = migration and old_version in (2, 3) and new_version >= 4
        if migration and old_version < 5 <= new_version:
            if db.execute("SELECT 1 FROM candidate.platform_operators LIMIT 1").fetchone():
                raise ValueError("designacion_inesperada")
        if migration and old_version < 6 <= new_version:
            for table in ("adult_registrations", "workspace_starter_terms", "weekly_workspace_usage", "weekly_account_usage"):
                if db.execute("SELECT 1 FROM candidate." + table + " LIMIT 1").fetchone():
                    raise ValueError("altas_o_cuotas_inesperadas")
        if migration and old_version < 7 <= new_version:
            if db.execute("SELECT 1 FROM candidate.workspaces WHERE personal IS NOT 0 LIMIT 1").fetchone():
                raise ValueError("espacio_personal_inesperado")
        if migration and old_version < 8 <= new_version:
            if db.execute("SELECT 1 FROM candidate.account_policy_acceptances LIMIT 1").fetchone():
                raise ValueError("aceptacion_previa_inesperada")
        if migration and old_version < 9 <= new_version:
            if db.execute("SELECT 1 FROM candidate.account_welcomes LIMIT 1").fetchone():
                raise ValueError("bienvenida_previa_inesperada")
        if migration and old_version < 10 <= new_version:
            for table in ("parent_consent_codes", "parent_consents"):
                if db.execute("SELECT 1 FROM candidate." + table + " LIMIT 1").fetchone():
                    raise ValueError("consentimiento_previo_inesperado")
        if migration and old_version < 11 <= new_version:
            for table in ("school_consent_approvals", "school_consent_codes", "school_consents"):
                if db.execute("SELECT 1 FROM candidate." + table + " LIMIT 1").fetchone():
                    raise ValueError("consentimiento_escolar_previo_inesperado")
        if new_version >= 12 and "reading_week_observations" not in after:
            raise ValueError("observaciones_ausentes")
        if new_version >= 13 and "workshop_assignments" not in after:
            raise ValueError("tareas_de_taller_ausentes")
        if migration and old_version < 13 <= new_version:
            if db.execute("SELECT 1 FROM candidate.workshop_assignments LIMIT 1").fetchone():
                raise ValueError("tareas_de_taller_previas_inesperadas")
        if new_version >= 14 and "reading_task_answers" not in after:
            raise ValueError("respuestas_de_lectura_ausentes")
        if migration and old_version < 14 <= new_version:
            if db.execute("SELECT 1 FROM candidate.reading_task_answers LIMIT 1").fetchone():
                raise ValueError("respuestas_de_lectura_previas_inesperadas")
        if new_version >= 15 and "reading_follow_ups" not in after:
            raise ValueError("seguimientos_ausentes")
        if migration and old_version < 15 <= new_version:
            if db.execute("SELECT 1 FROM candidate.reading_follow_ups LIMIT 1").fetchone():
                raise ValueError("seguimientos_previos_inesperados")
        if new_version >= 16 and "reading_follow_up_observations" not in after:
            raise ValueError("observaciones_de_seguimiento_ausentes")
        if migration and old_version < 16 <= new_version:
            if db.execute("SELECT 1 FROM candidate.reading_follow_up_observations LIMIT 1").fetchone():
                raise ValueError("observaciones_de_seguimiento_previas_inesperadas")
        if new_version >= 17 and "workshop_observations" not in after:
            raise ValueError("observaciones_del_taller_ausentes")
        if migration and old_version < 17 <= new_version:
            if db.execute("SELECT 1 FROM candidate.workshop_observations LIMIT 1").fetchone():
                raise ValueError("observaciones_del_taller_previas_inesperadas")
        if new_version >= 18 and "reading_follow_up_locations" not in after:
            raise ValueError("observaciones_de_localizacion_ausentes")
        if migration and old_version < 18 <= new_version:
            if db.execute("SELECT 1 FROM candidate.reading_follow_up_locations LIMIT 1").fetchone():
                raise ValueError("observaciones_de_localizacion_previas_inesperadas")
        if new_version >= 19:
            material_columns = db.execute("PRAGMA candidate.table_info(learning_materials)")
            if not any(column[1] == "format" and column[2] == "TEXT" for column in material_columns):
                raise ValueError("formato_de_material_ausente")
            if migration and old_version < 19 and db.execute(
                "SELECT 1 FROM candidate.learning_materials WHERE format IS NOT NULL LIMIT 1"
            ).fetchone():
                raise ValueError("libro_previo_inesperado")
        if new_version >= 20:
            expected = {
                "account_temporary_passwords": {"subject", "issued_at"},
                "reader_credentials": {"profile_id", "username", "salt", "password_hash", "set_by", "updated_at"},
            }
            for table, columns in expected.items():
                if table not in after or not columns <= {
                        column[1] for column in db.execute(f"PRAGMA candidate.table_info({table})")}:
                    raise ValueError("cuentas_directas_ausentes")
                # Temporary passwords and reader credentials did not exist before v20.
                if migration and old_version < 20 and db.execute(
                        f"SELECT 1 FROM candidate.{table} LIMIT 1").fetchone():
                    raise ValueError("cuentas_directas_previas_inesperadas")
        for table in before:
            if not re.fullmatch("[a-z_][a-z0-9_]*", table):
                raise ValueError("tabla_inesperada")
            cols = [r[1] for r in db.execute(f"PRAGMA main.table_info({table})")]
            if not all(re.fullmatch("[a-z_][a-z0-9_]*", col) for col in cols):
                raise ValueError("columna_inesperada")
            expected_cols = cols
            if to_v4 and table == "learning_profiles" and "synthetic_declared_at" not in cols:
                # initializeProfilePrivacy clears all four fields only when a hash existed.
                temporary = {"entry_hash", "entry_until", "session_hash", "session_until"}
                expected_cols = [
                    f"CASE WHEN entry_hash IS NOT NULL OR session_hash IS NOT NULL THEN NULL ELSE {col} END"
                    if col in temporary else col for col in cols
                ]
                if db.execute("SELECT 1 FROM candidate.learning_profiles WHERE "
                              "synthetic_declared_at IS NOT NULL OR synthetic_declared_by IS NOT NULL LIMIT 1").fetchone():
                    raise ValueError("declaracion_sintetica_inesperada")
            left = "SELECT " + ",".join(expected_cols) + " FROM main." + table
            right = "SELECT " + ",".join(cols) + " FROM candidate." + table
            if to_v4 and table == "workspace_invitations":
                # The v4 identity migration invalidates invitations issued under earlier terms.
                left += " WHERE workspace_id NOT IN (SELECT workspace_id FROM candidate.workspace_access_terms)"
            if (db.execute(left + " EXCEPT " + right + " LIMIT 1").fetchone()
                or db.execute(right + " EXCEPT " + left + " LIMIT 1").fetchone()
                or db.execute("SELECT COUNT(*) FROM ("+left+")").fetchone()
                   != db.execute("SELECT COUNT(*) FROM ("+right+")").fetchone()):
                raise ValueError("diferencia_de_contenido")
    finally:
        db.close()


if __name__ == "__main__":
    try:
        if len(sys.argv) != 4 or sys.argv[3] not in ("iguales","migracion"):
            raise ValueError("argumentos")
        compare(sys.argv[1], sys.argv[2], sys.argv[3] == "migracion")
        print("Integridad, relaciones y contenido previo verificados.")
    except (OSError, ValueError, sqlite3.Error):
        sys.exit("Las bases requieren revisión del operador. No se publicaron registros.")
