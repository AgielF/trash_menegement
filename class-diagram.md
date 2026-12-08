# Class Diagram (Kode Aktual) — Bersihku

> 📖 **DOKUMEN KANONIK** — File ini adalah sumber kebenaran tunggal untuk class diagram **kelas kode aktual** (controller/service/store), diperbarui 8 Desember 2026 (WIB) dari `backend/src/**` dan `frontend/src/**`.
> Ini **bukan** diagram domain-entity: struktur data ada di [erd-final.md](./erd-final.md). Diagram kelas domain historis tetap berada di `planning-*.md`.

## Backend

Modul domain (12): auth, houses, pickups, payments, admin, sync, import, expenses, cash-handovers, reports, areas, schedules (`backend/src/app.module.ts`, ditambah modul infra Prisma + Storage).

```mermaid
classDiagram
    class AuthController {
        +register(dto)
        +login(dto, res) cookie HttpOnly
        +me(user)
        +logout(res)
        +csrf(req, res)
    }
    class AuthService {
        +register(RegisterDto)
        +login(LoginDto)
    }
    class JwtStrategy {
        +validate(payload)
    }
    class PrismaService

    class PickupsController {
        +startDay()
        +getToday()
        +getMySchedule()
        +recordPickup(id, dto)
        +skip(id, dto)
        +uploadSubmissionPhoto(id, file)
        +getSubmissionPhoto(id)
        +getStats(range)
    }
    class PickupsService {
        +startDay(collectorId)
        +recordPickup(recordId, collectorId, dto)
        +skipRecord(recordId, collectorId, dto)
        +getStats(collectorId, range)
        +getTodayHouses(collectorId)
        +getMySchedule(collectorId)
        +uploadSubmissionPhoto(id, file, user)
        +getSubmissionPhoto(id, user)
    }
    class PickupsRecordService {
        +recordPickup(recordId, collectorId, dto)
        +skipRecord(recordId, collectorId, dto)
    }
    class PickupsScheduleService {
        +startDay(collectorId)
        +getTodayHouses(collectorId)
        +getMySchedule(collectorId)
    }
    class PickupsPhotoService {
        +uploadSubmissionPhoto(id, file, user)
        +getSubmissionPhoto(id, user)
    }
    class PickupsStatsService {
        +getStats(collectorId, range)
    }

    class SyncController {
        +push(payload)
        +pull(lastSyncedAt)
    }
    class SyncService {
        +pushOfflineData(payload, collectorId)
        +pullOfflineData(collectorId, lastSyncedAt)
        -syncHouses()
        -syncPickups()
        -syncPayments()
        -applySubmission()
    }

    class HousesService {
        +create(dto)
        +update(id, dto)
        +softDelete(houseId, userId, isAdmin)
        +findMyHouses(collectorId)
        +findOne(id, collectorId, isAdmin)
    }
    class PaymentsService {
        +addPayment(dto, receivedBy)
        +voidPayment(paymentId, receivedBy)
        +getOutstanding(houseId, user)
    }
    class AdminService {
        +getPendingUsers()
        +getHouses()
        +getCollectors()
        +getStats()
        +approveUser(userId, adminId)
        +rejectUser(userId, adminId)
        +reassignHouse(houseId, newCollectorId)
        +getSettings()
        +setKasbonLimit(value, adminId)
        +listValidations(query)
        +validationsSummary()
        +validationDetail(id)
        +acceptValidation(id, adminId)
        +rejectValidation(id, reason, adminId)
    }
    class ExpensesService {
        +listExpenses(query)
        +itemSuggestions()
        +createExpense(dto, recordedBy)
        +updateExpense(id, dto, editedBy)
        +deleteExpense(id, voidedBy)
        +voidExpense(id, reason, voidedBy)
    }
    class CashHandoversService {
        +create(dto, receivedBy)
        +void(id, reason, voidedBy)
    }
    class ReportsService {
        +cashReport(query)
        +collectorBalances()
    }
    class AreasService {
        +listAreas()
        +createArea(dto)
        +updateArea(id, dto)
        +removeArea(id)
        +assignCollector(areaId, dto)
        +removeCollector(areaId, collectorId)
        +saveRoute(areaId, dto)
        +getRoute(areaId)
        +getAreaAssignmentHistory(areaId)
    }
    class SchedulesService {
        +createAdjustment(dto, adminId)
        +cancelAdjustment(id)
        +listAdjustments()
        +getAdjustment(id)
    }
    class ImportService {
        +previewImport(file)
        +confirmImport(dto, uploadedBy)
    }

    class StorageService {
        <<interface>>
        +put(key, buffer, mime)
        +getStream(key)
        +exists(key)
        +delete(key)
    }
    class LocalDiskStorageService {
        +put(key, buffer, mime)
        +getStream(key)
        +exists(key)
        +delete(key)
    }

    AuthController --> AuthService
    AuthService --> PrismaService
    AuthService --> JwtStrategy : via JwtService sign
    PickupsController --> PickupsService
    PickupsService --> PickupsRecordService : delegasi
    PickupsService --> PickupsScheduleService : delegasi
    PickupsService --> PickupsPhotoService : delegasi
    PickupsService --> PickupsStatsService : delegasi
    PickupsPhotoService --> StorageService
    LocalDiskStorageService ..|> StorageService
    SyncController --> SyncService
    SyncService --> PrismaService
    HousesService --> PrismaService
    PaymentsService --> PrismaService
    AdminService --> PrismaService
    ExpensesService --> PrismaService
    CashHandoversService --> PrismaService
    ReportsService --> PrismaService
    AreasService --> PrismaService
    SchedulesService --> PrismaService
    ImportService --> PrismaService
```

Catatan: `PickupsService` (72 baris) adalah facade — keempat sub-service dibuat manual di constructor-nya (`new PickupsRecordService(prisma)`, dst.), bukan DI container. `StorageService` di-inject lewat token `STORAGE_SERVICE` ke `LocalDiskStorageService`.

## Frontend

```mermaid
classDiagram
    class HttpClient {
        <<module shared/api/http>>
        +configureHttp(hooks)
        +getCsrfToken()
        +clearCsrfToken()
        +request(config, schema?)
    }
    class AuthStore {
        <<zustand store>>
        +hydrate()
        +setSession(user)
        +logout(options)
    }
    class AuthApi {
        <<module features/auth/api>>
        +postLogin(body)
        +postRegister(body)
    }
    class BersihkuDB {
        <<Dexie>>
        +houses
        +pickups
        +payments
        +sessions
        +outbox
        +submissions
        +meta
    }
    class SyncModule {
        <<module features/sync/service>>
        +runPull()
        +runPush()
        +runUploadWorker()
        +pushLocalSnapshot()
        +enqueueOutbox(item)
        +refreshPendingCount()
        +startSyncTriggers()
    }
    class PullWorker {
        <<module features/sync/pull>>
        +pullOnce()
        +cleanupInvalidLocalPickups()
    }
    class PushWorker {
        <<module features/sync/push>>
        +pushOnce()
    }
    class UploadWorker {
        <<module features/sync/upload-worker>>
        +uploadPendingSubmissions()
    }
    class SyncState {
        <<zustand store sync-state>>
        +setSync()
    }

    AuthApi --> HttpClient
    AuthApi --> AuthStore
    HttpClient --> AuthStore : hook onUnauthorized
    SyncModule --> PullWorker
    SyncModule --> PushWorker
    SyncModule --> UploadWorker
    SyncModule --> BersihkuDB
    SyncModule --> SyncState
    SyncModule --> HttpClient
    PullWorker --> BersihkuDB
    PushWorker --> BersihkuDB
    UploadWorker --> BersihkuDB
```

Catatan: `HttpClient` adalah instance Axios (`withCredentials: true`) + fungsi modul, bukan class — digambar sebagai kelas agar relasinya terbaca. Token CSRF hanya di memori modul; JWT tidak pernah di frontend (cookie HttpOnly backend).
