"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/src/shared/query/queryKeys";
import { useAccess, useUserId } from "@/src/features/auth/model/useAuthAccess";
import { scheduleService, type AvailabilitySlot } from "@/src/features/schedule/api/schedule.service";

export function usePublicDoctors() {
  return useQuery({
    queryKey: queryKeys.public.doctors(),
    queryFn: scheduleService.publicDoctors,
    staleTime: 10 * 60 * 1000,
  });
}

export function useAvailableDoctors(caseId: string, date: string, enabled: boolean) {
  const { userId, enabled: loggedIn } = useAccess();
  return useQuery({
    queryKey: queryKeys.patient.availableDoctors(userId, caseId, date),
    queryFn: ({ signal }) => scheduleService.availableDoctors(caseId, date, signal),
    enabled: enabled && loggedIn,
    staleTime: 0,
  });
}

export function useBookAppointment() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: scheduleService.book,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.patient.root(userId) }),
  });
}

export function useCancelAppointment() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: (id: string) => scheduleService.cancelAppointment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.patient.root(userId) }),
  });
}

export function useDoctorAvailability(weekStart: string) {
  const { userId, enabled } = useAccess("doctor");
  return useQuery({
    queryKey: queryKeys.doctor.availability(userId, weekStart),
    queryFn: () => scheduleService.getAvailability(weekStart),
    enabled,
  });
}

export function useSetAvailability(weekStart: string) {
  const qc = useQueryClient();
  const userId = useUserId("doctor");
  return useMutation({
    mutationFn: (slots: AvailabilitySlot[]) => scheduleService.setAvailability(weekStart, slots),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.doctor.availability(userId, weekStart) }),
  });
}

export function useDoctorAppointments() {
  const { userId, enabled } = useAccess("doctor");
  return useQuery({
    queryKey: queryKeys.doctor.appointments(userId),
    queryFn: scheduleService.doctorAppointments,
    enabled,
    staleTime: 60 * 1000,
  });
}