package library.management.app;

import library.management.exception.GenderPolicyException;
import library.management.exception.SeatUnavailableException;
import library.management.model.AllocateSeatCommand;
import library.management.model.AllocationMode;
import library.management.model.ExpenseCategory;
import library.management.model.Gender;
import library.management.model.Library;
import library.management.model.Member;
import library.management.model.Owner;
import library.management.model.Plan;
import library.management.model.PaymentMode;
import library.management.model.Room;
import library.management.model.Seat;
import library.management.model.Shift;
import library.management.model.Subscription;
import library.management.service.LibraryManagementService;

import java.time.LocalDate;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Drives the system the way an owner would: set up the library, run a day
 * (onboard, allocate, collect, check-in, spend), then read the dashboard. Ends
 * with a concurrency check on the core invariant (no double-booking).
 *
 *   cd LLD/code && javac $(find library -name '*.java') && java library.management.app.LibraryDemo
 */
public final class LibraryDemo {

    public static void main(String[] args) throws InterruptedException {
        ownersDay();
        concurrencyCheck();
    }

    private static void ownersDay() {
        System.out.println("=== The owner runs the library (activity feed) ===");
        Owner owner = new Owner("o1", "Ramesh", "9800000000");
        Library library = new Library("lib1", "Gyaan Study Library", owner);
        LibraryManagementService svc = new LibraryManagementService(library, new ConsoleActivityLog());

        // 1) Owner sets up rooms, seats, shifts, plans.
        Shift morning = new Shift("fh-am", "Morning", 360, 720);
        Room fixedHall = new Room("fixed-hall", "Fixed Hall", 5, Gender.ANY).addShift(morning);
        for (int i = 1; i <= 5; i++) fixedHall.addSeat(new Seat("S" + i, "S" + i));
        Room floatingZone = new Room("floating-zone", "Floating Zone", 2, Gender.ANY)
                .addShift(new Shift("fz-am", "Morning", 360, 720));
        Room ladiesHall = new Room("ladies-hall", "Ladies Hall", 3, Gender.FEMALE)
                .addShift(new Shift("lh-am", "Morning", 360, 720))
                .addSeat(new Seat("L1", "L1")).addSeat(new Seat("L2", "L2"));
        svc.addRoom(fixedHall); svc.addRoom(floatingZone); svc.addRoom(ladiesHall);
        Plan fixed = svc.addPlan(new Plan("plan-fixed", "Fixed Monthly", AllocationMode.FIXED, 1500, 30));
        Plan floating = svc.addPlan(new Plan("plan-float", "Floating Monthly", AllocationMode.FLOATING, 1200, 30));

        // 2) Onboard members.
        Member asha = svc.onboardMember(new Member("asha", "Asha", Gender.FEMALE, "9811111111"));
        Member bala = svc.onboardMember(new Member("bala", "Bala", Gender.MALE, "9822222222"));
        Member chirag = svc.onboardMember(new Member("chirag", "Chirag", Gender.MALE, "9833333333"));
        Member diya = svc.onboardMember(new Member("diya", "Diya", Gender.FEMALE, "9844444444"));
        Member esha = svc.onboardMember(new Member("esha", "Esha", Gender.FEMALE, "9855555555"));

        // 3) Allocate seats (fixed, floating, ladies-only).
        LocalDate today = LocalDate.now();
        Subscription ashaSub = svc.allocateSeat(new AllocateSeatCommand(asha.id(), fixed.id(), fixedHall.id(), "S1", "fh-am", today));
        Subscription balaSub = svc.allocateSeat(new AllocateSeatCommand(bala.id(), fixed.id(), fixedHall.id(), "S2", "fh-am", today));
        Subscription chiragSub = svc.allocateSeat(new AllocateSeatCommand(chirag.id(), floating.id(), floatingZone.id(), null, "fz-am", today));
        Subscription diyaSub = svc.allocateSeat(new AllocateSeatCommand(diya.id(), fixed.id(), ladiesHall.id(), "L1", "lh-am", today));

        // Rules the owner relies on:
        System.out.println("   (rule) Esha tries seat S1 (already Asha's):");
        try { svc.allocateSeat(new AllocateSeatCommand(esha.id(), fixed.id(), fixedHall.id(), "S1", "fh-am", today)); }
        catch (SeatUnavailableException e) { System.out.println("     -> blocked: " + e.getMessage()); }
        System.out.println("   (rule) Bala (male) tries the Ladies Hall:");
        try { svc.allocateSeat(new AllocateSeatCommand(bala.id(), fixed.id(), ladiesHall.id(), "L2", "lh-am", today)); }
        catch (GenderPolicyException e) { System.out.println("     -> blocked: " + e.getMessage()); }

        // 4) Collect payments (Bala pays partial -> a due).
        svc.collectPayment(asha.id(), ashaSub.id(), 1500, PaymentMode.UPI);
        svc.collectPayment(bala.id(), balaSub.id(), 1000, PaymentMode.CASH);   // owes 500
        svc.collectPayment(chirag.id(), chiragSub.id(), 1200, PaymentMode.UPI);
        svc.collectPayment(diya.id(), diyaSub.id(), 1500, PaymentMode.CASH);

        // 5) Daily attendance.
        svc.checkIn(asha.id(), fixedHall.id());
        svc.checkIn(chirag.id(), floatingZone.id());

        // 6) Expenses.
        svc.recordExpense(ExpenseCategory.RENT, 8000, "March rent");
        svc.recordExpense(ExpenseCategory.ELECTRICITY, 1200, "March bill");

        // 7) The owner opens the dashboard — everything in one place.
        System.out.println("\n=== Owner's dashboard ===");
        System.out.println(svc.dashboard());
    }

    /** The one invariant that must never break, checked under threads. */
    private static void concurrencyCheck() throws InterruptedException {
        System.out.println("\n=== Concurrency — 20 members race for the same seat ===");
        Owner owner = new Owner("o", "Owner", "9");
        Library library = new Library("l", "Race Library", owner);
        LibraryManagementService svc = new LibraryManagementService(library);
        Room hall = new Room("hall", "Hall", 100, Gender.ANY).addShift(new Shift("am", "Morning", 360, 720));
        hall.addSeat(new Seat("S1", "S1"));
        svc.addRoom(hall);
        svc.addPlan(new Plan("p", "Fixed", AllocationMode.FIXED, 1000, 30));
        int n = 20;
        for (int i = 0; i < n; i++) svc.onboardMember(new Member("m" + i, "M" + i, Gender.ANY, "9"));

        AtomicInteger wins = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(n);
        for (int i = 0; i < n; i++) {
            final String mid = "m" + i;
            new Thread(() -> {
                try {
                    start.await();
                    svc.allocateSeat(new AllocateSeatCommand(mid, "p", "hall", "S1", "am", LocalDate.now()));
                    wins.incrementAndGet();
                } catch (Exception ignored) {
                } finally {
                    done.countDown();
                }
            }).start();
        }
        start.countDown();
        done.await();
        System.out.println("   winners = " + wins.get() + " (expected 1)");
        if (wins.get() != 1) throw new AssertionError("double-booking! winners=" + wins.get());
        System.out.println("   PASS — exactly one member got the seat");
    }
}
