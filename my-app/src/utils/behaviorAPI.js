export async function detectBehavior(base64Image) {
  const formData = new FormData();
  formData.append("image", base64Image);

  try {
    const response = await fetch("http://127.0.0.1:8000/detect_behavior/", {
      method: "POST",
      body: formData
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error calling behavior API:", error);
    return null;
  }
}
