import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { User, UserState } from "../api/types";

const auth = vi.hoisted(() => ({
  value: {
    user: null as User | null,
    isAuthenticated: false,
    isLoading: false,
    refreshUser: vi.fn(async () => {}),
  },
}));

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => auth.value }));

vi.mock("../api/approval.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/approval.api")>();
  return {
    ...actual,
    requestApi: {
      listAccount: vi.fn(async () => []),
      createAccount: vi.fn(async () => ({})),
      listStorage: vi.fn(async () => []),
      createStorage: vi.fn(async () => ({})),
      listToken: vi.fn(async () => []),
      createToken: vi.fn(async () => ({})),
    },
  };
});

import { requestApi } from "../api/approval.api";
import { ApprovePage } from "../pages/ApprovePage";

function signIn(state: UserState) {
  auth.value.user = {
    id: "1",
    email: "a@pduni.edu.vn",
    display_name: "An",
    role: "student",
    credits: 1000,
    storage_used: 0,
    storage_limit: 236 * 1024 * 1024,
    first_use: null,
    state,
  };
  auth.value.isAuthenticated = true;
}

const renderPage = (entry = "/approve") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ApprovePage />
    </MemoryRouter>,
  );

describe("ApprovePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.value.user = null;
    auth.value.isAuthenticated = false;
  });

  it("asks signed-out visitors to sign in with Microsoft", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: /Yêu cầu tài khoản UAI/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Đăng nhập để gửi yêu cầu/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Đăng nhập bằng Microsoft/i })).toBeInTheDocument();
  });

  it("shows the access request form to an inactive account and validates it", async () => {
    signIn("inactive");
    renderPage();
    expect(screen.getByRole("heading", { name: /Yêu cầu cấp quyền truy cập/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Mã sinh viên/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu cấp quyền/i }));
    expect(await screen.findByText(/Vui lòng nhập họ và tên/i)).toBeInTheDocument();
    expect(requestApi.createAccount).not.toHaveBeenCalled();
  });

  it("hides student fields for teachers and sends the request", async () => {
    signIn("inactive");
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^Giảng viên$/i }));
    expect(screen.queryByLabelText(/Mã sinh viên/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Họ và tên/i), { target: { value: "Nguyễn An" } });
    fireEvent.change(screen.getByLabelText(/Ngày sinh/i), { target: { value: "1990-01-01" } });
    fireEvent.change(screen.getByLabelText(/Mục đích sử dụng/i), { target: { value: "Soạn bài giảng và nghiên cứu" } });
    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu cấp quyền/i }));

    await waitFor(() => expect(requestApi.createAccount).toHaveBeenCalledTimes(1));
    expect(vi.mocked(requestApi.createAccount).mock.calls[0][0]).toMatchObject({
      full_name: "Nguyễn An",
      student_status: "teacher",
      student_id: undefined,
    });
    expect(auth.value.refreshUser).toHaveBeenCalled();
  });

  it("tells a pending account its request is waiting", () => {
    signIn("pending");
    renderPage();
    expect(screen.getByRole("heading", { name: /Yêu cầu đang chờ duyệt/i })).toBeInTheDocument();
  });

  it("offers storage and token requests to an active account", async () => {
    signIn("active");
    renderPage();
    expect(screen.getByRole("button", { name: /Tăng dung lượng lưu trữ/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tăng token/i })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /512 MB/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /1080 MB/i })).toBeInTheDocument();
  });

  it("sends a token limit increase request from ?type=token_increase", async () => {
    signIn("active");
    renderPage("/approve?type=token_increase");
    await waitFor(() => expect(requestApi.listToken).toHaveBeenCalled());

    // A limit not above the current one (default 1000) is rejected client-side.
    fireEvent.change(screen.getByLabelText(/Giới hạn token mong muốn/i), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/Lý do/i), { target: { value: "Cần thêm token để làm đồ án." } });
    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu/i }));
    expect(await screen.findByText(/Giới hạn mới phải lớn hơn giới hạn hiện tại/i)).toBeInTheDocument();
    expect(requestApi.createToken).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Giới hạn token mong muốn/i), { target: { value: "5000" } });
    fireEvent.click(screen.getByRole("button", { name: /Gửi yêu cầu/i }));

    await waitFor(() =>
      expect(requestApi.createToken).toHaveBeenCalledWith(5000, "Cần thêm token để làm đồ án."),
    );
    expect(await screen.findByText(/Đã gửi yêu cầu/i)).toBeInTheDocument();
  });
});
