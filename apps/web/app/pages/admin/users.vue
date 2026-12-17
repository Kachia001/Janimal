<script setup lang="ts">
import { Search, RefreshCw, UserRound, ChevronLeft, ChevronRight } from '@lucide/vue'

const MEMBER_ACTIONS = {
  suspend: ['이용 정지', '모든 기기에서 로그아웃되며 정지를 해제할 때까지 로그인할 수 없습니다.'],
  restore: ['정지 해제', '다시 로그인해 서비스를 이용할 수 있습니다.'],
  promote: ['관리자 지정', '회원 정보를 조회하고 동물 등록, 상담, 입양 심사를 할 수 있게 됩니다.'],
  demote: ['관리자 해제', '일반 회원으로 변경되어 관리자 기능을 사용할 수 없게 됩니다.'],
}

const account = useAccountStore()
const {
  members,
  total,
  pages,
  page,
  search,
  appliedSearch,
  loading,
  saving,
  error,
  saveError,
  change,
  superAdmin,
  canManage,
  load,
  confirm,
  save,
} = useMemberManagement()
function clearSearch() {
  search.value = ''
  return load()
}
</script>
<template>
  <section class="min-w-0 overflow-hidden rounded-2xl border bg-white">
    <div class="flex flex-wrap items-center gap-3 p-5 sm:p-6">
      <h2 class="mr-auto text-lg font-bold">
        {{ appliedSearch ? '검색 결과' : '전체 이용자' }}
        <span class="ml-1 text-secondary-foreground">{{ total.toLocaleString() }}명</span>
      </h2>
      <UiButton
        variant="ghost"
        size="icon"
        class="rounded-xl text-muted-foreground"
        aria-label="이용자 목록 새로고침"
        :disabled="loading"
        @click="load(page, appliedSearch)"
      >
        <RefreshCw :class="{ 'animate-spin': loading }" />
      </UiButton>
      <form class="flex w-full gap-2 sm:w-auto" role="search" @submit.prevent="load()">
        <label class="relative min-w-0 flex-1">
          <Search class="absolute top-3 left-3 size-4 text-muted-foreground" />
          <UiInput
            v-model="search"
            type="search"
            aria-label="이름 또는 이메일"
            maxlength="254"
            placeholder="이름 또는 이메일"
            class="h-10 rounded-xl pl-9 sm:w-60"
          />
        </label>
        <UiButton type="submit" class="h-10 rounded-xl" :disabled="loading">검색</UiButton>
      </form>
    </div>
    <p v-if="appliedSearch" class="flex items-center gap-3 px-5 pb-4 text-sm sm:px-6">
      <span class="truncate">“{{ appliedSearch }}”</span>
      <button
        class="shrink-0 text-muted-foreground underline"
        :disabled="loading"
        @click="clearSearch"
      >
        검색 초기화
      </button>
    </p>
    <p v-if="error" role="alert" class="px-6 pb-4 text-destructive">{{ error }}</p>
    <div
      class="hidden border-y bg-muted px-6 py-3 text-sm font-medium text-muted-foreground md:grid md:grid-cols-[minmax(0,1fr)_7rem_6rem_12rem]"
    >
      <span>이용자</span>
      <span>권한</span>
      <span>상태</span>
      <span class="text-right">관리</span>
    </div>
    <ul :aria-busy="loading" class="divide-y">
      <li
        v-for="member in members"
        :key="member.id"
        class="grid grid-cols-[auto_1fr] items-center gap-y-3 border-t px-5 py-5 first:border-t-0 md:grid-cols-[minmax(0,1fr)_7rem_6rem_12rem] md:border-t-0 md:px-6"
      >
        <div class="col-span-2 flex min-w-0 items-center gap-3 pr-3 md:col-span-1">
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
          >
            <UserRound class="size-5" />
          </span>
          <div class="min-w-0">
            <p class="font-semibold">
              {{ member.displayName || member.email.split('@')[0] }}
              <span
                v-if="account.member?.id === member.id"
                class="text-xs text-secondary-foreground"
              >
                (나)
              </span>
            </p>
            <p class="text-sm text-muted-foreground">{{ member.email }}</p>
            <p class="mt-1 text-xs text-muted-foreground">
              {{ new Date(member.createdAt).toLocaleDateString('ko-KR') }} 가입
            </p>
          </div>
        </div>
        <span class="mr-3 text-sm font-medium">{{ ROLE_LABELS[member.role] }}</span>
        <span
          class="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
          :class="member.suspendedAt ? 'bg-red-50 text-destructive' : 'bg-[#e6f5ec] text-[#27734e]'"
        >
          <span class="size-1.5 rounded-full bg-current" />
          {{ member.suspendedAt ? '이용 정지' : '이용 중' }}
        </span>
        <div v-if="canManage(member)" class="col-span-2 flex justify-end gap-2 md:col-span-1">
          <UiButton
            v-if="superAdmin"
            variant="outline"
            size="sm"
            class="rounded-lg"
            :disabled="loading"
            @click="confirm(member, member.role === 'USER' ? 'promote' : 'demote')"
          >
            {{ member.role === 'USER' ? '관리자 지정' : '관리자 해제' }}
          </UiButton>
          <UiButton
            variant="outline"
            size="sm"
            class="rounded-lg"
            :class="{ 'text-destructive': !member.suspendedAt }"
            :disabled="loading"
            @click="confirm(member, member.suspendedAt ? 'restore' : 'suspend')"
          >
            {{ member.suspendedAt ? '정지 해제' : '이용 정지' }}
          </UiButton>
        </div>
      </li>
    </ul>
    <p
      v-if="!members.length && !error"
      class="py-14 text-center text-sm text-muted-foreground"
      role="status"
    >
      {{ loading ? '이용자를 불러오고 있습니다.' : '일치하는 이용자가 없습니다.' }}
    </p>
    <div v-if="pages > 1" class="flex items-center justify-center gap-5 border-t py-4 text-sm">
      <UiButton
        size="icon"
        variant="outline"
        aria-label="이전 페이지"
        :disabled="page <= 1 || loading"
        @click="load(page - 1, appliedSearch)"
      >
        <ChevronLeft />
      </UiButton>
      {{ page }} / {{ pages }}
      <UiButton
        size="icon"
        variant="outline"
        aria-label="다음 페이지"
        :disabled="page >= pages || loading"
        @click="load(page + 1, appliedSearch)"
      >
        <ChevronRight />
      </UiButton>
    </div>
    <UiDialog
      :open="!!change"
      @update:open="
        (open) => {
          if (!open && !saving) change = undefined
        }
      "
    >
      <UiDialogContent class="rounded-3xl sm:max-w-md" :show-close-button="!saving">
        <template v-if="change">
          <UiDialogHeader class="pr-8 text-left">
            <UiDialogTitle>{{ MEMBER_ACTIONS[change.action][0] }}</UiDialogTitle>
            <UiDialogDescription class="grid gap-2 leading-relaxed">
              <strong class="text-foreground">{{ change.member.email }}</strong>
              {{ MEMBER_ACTIONS[change.action][1] }}
            </UiDialogDescription>
          </UiDialogHeader>
          <p v-if="saveError" role="alert" class="text-sm text-destructive">{{ saveError }}</p>
          <div class="flex justify-end gap-2">
            <UiButton variant="outline" :disabled="saving" @click="change = undefined">
              취소
            </UiButton>
            <UiButton
              :variant="
                change.action === 'suspend' || change.action === 'demote'
                  ? 'destructive'
                  : 'default'
              "
              :disabled="saving"
              @click="save"
            >
              {{ saving ? '처리 중…' : MEMBER_ACTIONS[change.action][0] }}
            </UiButton>
          </div>
        </template>
      </UiDialogContent>
    </UiDialog>
  </section>
</template>
