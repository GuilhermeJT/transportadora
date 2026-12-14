package com.guilhermejt.transportadora.repository;

import com.guilhermejt.transportadora.model.Viagem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ViagemRepository extends JpaRepository<Viagem, Integer> {

    // responsável: nome completo traz só aquela pessoa (PEDRO não traz PEDRO TADEU); pedaço do nome traz todos que têm
    @Query("""
    SELECT v FROM Viagem v
    LEFT JOIN v.responsavel r
    LEFT JOIN v.motorista m
    LEFT JOIN v.veiculo ve
    WHERE v.dataEmbarque BETWEEN :inicio AND :fim
      AND (:motorista = '' OR LOWER(m.nome) LIKE LOWER(CONCAT('%', :motorista, '%')))
      AND (:placa = '' OR LOWER(ve.placa) LIKE LOWER(CONCAT('%', :placa, '%')))
      AND (:responsavel = '' OR LOWER(TRIM(r.nome)) = LOWER(:responsavel)
           OR (LOWER(r.nome) LIKE LOWER(CONCAT('%', :responsavel, '%'))
               AND NOT EXISTS (SELECT 1 FROM Pessoa p WHERE LOWER(TRIM(p.nome)) = LOWER(:responsavel))))
    ORDER BY v.dataEmbarque ASC
""")
    List<Viagem> filtrar(@Param("inicio") LocalDate inicio,
                         @Param("fim") LocalDate fim,
                         @Param("motorista") String motorista,
                         @Param("placa") String placa,
                         @Param("responsavel") String responsavel);

    boolean existsByVeiculoId(Integer veiculoId);
}
