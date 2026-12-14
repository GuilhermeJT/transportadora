package com.guilhermejt.transportadora.integracao;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

class VeiculoApiTest extends IntegracaoBase {

    private String veiculo(String modelo, String placa, String tipo) {
        return "{\"modelo\":\"%s\",\"placa\":\"%s\",\"tipo\":\"%s\"}".formatted(modelo, placa, tipo);
    }

    @Test
    void guardaETrocaOTipo() {
        int id = criarEObterId("/veiculo", veiculo("CARRETA", "BAN-2G55", "CARRETA"));
        assertThat(buscar("/veiculo/" + id).get("tipo").asText()).isEqualTo("CARRETA");
        assertThat(put("/veiculo/" + id, "{\"tipo\":\"CAMINHAO\"}").getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(buscar("/veiculo/" + id).get("tipo").asText()).isEqualTo("CAMINHAO");
        assertThat(buscar("/veiculo/" + id).get("placa").asText()).isEqualTo("BAN-2G55");
        assertThat(post("/veiculo", veiculo("X", "QQQ-1111", "AVIAO")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void naoAceitaPlacaRepetidaMesmoEscritaDiferente() {
        long antes = quantidade("veiculo");
        for (String placa : new String[]{"HSI-0965", "hsi0965", " HSI 0965 "}) {
            var resposta = post("/veiculo", veiculo("OUTRO", placa, "CAMINHAO"));
            assertThat(resposta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(resposta.getBody().get("mensagem").asText()).contains("Já existe um veículo com a placa HSI-0965");
        }
        assertThat(put("/veiculo/" + outroCaminhao, "{\"placa\":\"HSI0965\"}").getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(quantidade("veiculo")).isEqualTo(antes);
        assertThat(buscar("/veiculo/" + outroCaminhao).get("placa").asText()).isEqualTo("ABC-1234");
        // salvar o próprio veículo sem trocar a placa continua valendo
        assertThat(put("/veiculo/" + caminhao, veiculo("FH 400", "HSI-0965", "CAMINHAO")).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void guardaAPlacaSempreNoMesmoFormato() {
        int id = criarEObterId("/veiculo", veiculo("SCANIA", "xyz1d23", "CAMINHAO"));
        assertThat(buscar("/veiculo/" + id).get("placa").asText()).isEqualTo("XYZ-1D23");
    }

    @Test
    void caminhaoComFreteOuAbastecimentoNaoViraCarreta() {
        assertThat(post("/abastecimento", """
            {"data":"05/11/2026","empresa":{"id":%d},"nf":1,"veiculo":{"id":%d},"litros":100,"valorUni":6,"desconto":0,"condicao":{"id":%d}}
            """.formatted(empresa, caminhao, pendente)).getStatusCode()).isEqualTo(HttpStatus.OK);
        var resposta = put("/veiculo/" + caminhao, "{\"tipo\":\"CARRETA\"}");
        assertThat(resposta.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(resposta.getBody().get("mensagem").asText()).contains("tem frete ou abastecimento");
        assertThat(put("/veiculo/" + outroCaminhao, "{\"tipo\":\"CARRETA\"}").getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void lancamentoSemMotoristaOuVeiculoContinuaNasSomas() {
        assertThat(post("/abastecimento", """
            {"data":"05/11/2026","empresa":{"id":%d},"nf":1,"litros":100,"valorUni":6,"desconto":0}
            """.formatted(empresa)).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(post("/despesa", "{\"dataDespesa\":\"2026-11-05\",\"descricao\":\"X\",\"nf\":1,\"valor\":10}").getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(post("/viagem", "{\"dataEmbarque\":\"05/11/2026\",\"km\":10,\"valorPorKm\":10}").getStatusCode()).isEqualTo(HttpStatus.OK);
        for (String rota : new String[]{"/abastecimento", "/despesa", "/viagem"}) {
            String periodo = rota + "/filtro?inicio=2026-11-01&fim=2026-11-30";
            assertThat(buscar(periodo)).as(rota).hasSize(1);
            assertThat(buscar(periodo + "&placa=hsi")).as(rota).isEmpty();
        }
    }
}
